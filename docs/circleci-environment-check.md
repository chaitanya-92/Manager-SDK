# Optional CircleCI Android environment diagnostics

This is an opt-in environment inventory, not a native build worker or an APK generation job.

- Standard x86 Docker medium resource class.
- Uses CircleCI's stock Android convenience image.
- No source checkout, upstream scripts, signing secrets, or artifact publication.
- Normal pushes continue to run the existing workspace verification workflow only.
- To run one diagnostic, open the Manager-SDK project in CircleCI, select Pipelines > Trigger Pipeline, select main, set the Boolean pipeline parameter android-environment-check to true, and submit. Inspect the resulting android-environment-diagnostics workflow.
- Confirm the free credit balance before triggering. Do not upgrade the plan or purchase credits for this check.

A successful result proves the standard Android SDK tools were present in this container only. It does not connect Render to a persistent worker, establish native adapter compatibility, or verify a manager or root engine. Any device acceptance testing must use the upstream-supported authorization model on an owned or explicitly authorized device.
