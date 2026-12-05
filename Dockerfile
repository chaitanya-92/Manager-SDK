FROM node:22-bookworm-slim AS build
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl apksigner aapt zipalign android-framework-res libsmali-java && rm -rf /var/lib/apt/lists/*
COPY package*.json ./
RUN npm install --no-audit --no-fund
COPY . .
RUN ROOTLAB_REAL_APK_TEST=1 npm test && npm run build
FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production
RUN apt-get update && apt-get install -y --no-install-recommends openssl apksigner aapt zipalign android-framework-res libsmali-java && rm -rf /var/lib/apt/lists/*
COPY --from=build --chown=node:node /app/dist ./dist
# Include hosted web modules, never the native worker or generated signing keys.
COPY --from=build --chown=node:node /app/worker/gcp-web.mjs /app/worker/render-web.mjs /app/worker/project-store.mjs /app/worker/hosted-start.mjs /app/worker/circleci.mjs /app/worker/remote-worker.mjs /app/worker/cloud-signing.mjs /app/worker/apk-signing.mjs /app/worker/branding-preview.mjs ./worker/
COPY --from=build --chown=node:node /app/src/model.mjs /app/src/forks.mjs ./src/
USER node
# Validate imports in the final image, not only in the full source checkout.
RUN node --input-type=module -e "await import('./worker/hosted-start.mjs'); const {compileBrandingPreview}=await import('./worker/branding-preview.mjs'); const p=await compileBrandingPreview({framework:'kernelsu',name:'Runtime check',package:'org.rootlab.runtimecheck',commit:'a'.repeat(40)}); if(!p.bytes.length)throw Error('Preview compilation failed')"
EXPOSE 8080
CMD ["node","worker/hosted-start.mjs"]
