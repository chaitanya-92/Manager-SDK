import hashlib
import pathlib
import re
import struct
import sys
import zipfile

def icon_path(badging):
    application = next((line for line in badging.splitlines() if line.startswith("application: ")), "")
    match = re.search(r"\bicon='([^']+)'", application)
    if match:
        return match.group(1)
    # Some aapt versions only emit density-specific application icon rows.
    paths = re.findall(r"(?m)^application-icon-\d+:'([^']+)'\s*$", badging)
    if paths and len(set(paths)) == 1:
        return paths[0]
    raise ValueError("No unambiguous application icon in APK badging")

def verify(apk, badging, out):
    path = icon_path(pathlib.Path(badging).read_text())
    with zipfile.ZipFile(apk) as archive:
        data = archive.read(path)
    if data[:8] != bytes.fromhex("89504e470d0a1a0a") or data[12:16] != b"IHDR":
        raise ValueError("Expected compiled PNG launcher resource")
    width, height = struct.unpack(">II", data[16:24])
    if (width, height) != (128, 128):
        raise ValueError("Compiled launcher resource dimensions do not match fixture")
    pathlib.Path(out).write_text(
        f"Compiled application icon: {path}\nDimensions: {width} x {height}\n"
        f"Compiled resource SHA-256: {hashlib.sha256(data).hexdigest()}\n"
        "Scope: PNG resource presence and dimensions; not a rendered-device screenshot.\n"
    )
    print("Compiled application PNG resource verified.")

def self_test():
    expected = "res/ab.png"
    assert icon_path("application: label='Root Lab Reference' icon='res/ab.png'") == expected
    assert icon_path("application-icon-160:'res/ab.png'\napplication-icon-320:'res/ab.png'") == expected
    for invalid in ["application: label='Test'", "application-icon-160:'res/a.png'\napplication-icon-320:'res/b.png'"]:
        try:
            icon_path(invalid)
        except ValueError:
            pass
        else:
            raise AssertionError("Missing or ambiguous icon was accepted")
    print("APK icon metadata parser regression tests passed.")

if __name__ == "__main__":
    if sys.argv[1:] == ["--self-test"]:
        self_test()
    else:
        verify(*sys.argv[1:])
