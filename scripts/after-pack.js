// Ad-hoc sign the macOS app so Apple Silicon can launch it without a Developer ID.
const { execFileSync } = require('child_process');
const fs = require('fs'), path = require('path');

module.exports = async function afterPack(ctx) {
  if (ctx.packager.platform.name !== 'mac') return;
  const appPath = path.join(ctx.appOutDir, ctx.packager.appInfo.productFilename + '.app');
  if (!fs.existsSync(appPath)) {
    console.warn('[after-pack] app not found, skip signing: ' + appPath);
    return;
  }
  execFileSync('codesign', ['--force', '--deep', '--sign', '-', appPath], { stdio: 'inherit' });
  execFileSync('codesign', ['--verify', '--deep', '--strict', appPath], { stdio: 'inherit' });
};
