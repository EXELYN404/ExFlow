#!/usr/bin/env node
// The Android engine is built with a CA path compiled into libcurl, and the
// host writes the bundle there at startup. If the identifier or either path
// changes alone, HTTPS in the APK fails with "certificate is not correctly
// signed by the trusted CA", so this gate keeps all three in step.
import { readFileSync, statSync } from 'node:fs';

const identifier = JSON.parse(readFileSync('src-tauri/tauri.conf.json', 'utf8')).identifier;
const expected = `/data/data/${identifier}/files/${identifier}/cacert.pem`;
const problems = [];

const build = readFileSync('scripts/build-curl-android.sh', 'utf8');
if (!build.includes('CA_BUNDLE_PATH="/data/data/$IDENTIFIER/files/$IDENTIFIER/cacert.pem"')) {
  problems.push('build-curl-android.sh no longer derives CA_BUNDLE_PATH from the app identifier');
}
if (!build.includes('-DCURL_CA_BUNDLE="$CA_BUNDLE_PATH"')) {
  problems.push('build-curl-android.sh does not pass CURL_CA_BUNDLE to the curl build');
}

const host = readFileSync('src-tauri/src/lib.rs', 'utf8');
if (!host.includes('const CA_BUNDLE: &str = include_str!("../cacert.pem");')) {
  problems.push('src-tauri/src/lib.rs does not embed src-tauri/cacert.pem');
}
if (!/join\("files"\)[\s\S]{0,80}join\("cacert\.pem"\)/.test(host)) {
  problems.push('src-tauri/src/lib.rs does not write the bundle under /data/data/<id>/files/<id>');
}

const bundle = 'src-tauri/cacert.pem';
if (!statSync(bundle).size) problems.push(`${bundle} is empty`);
const pem = readFileSync(bundle, 'utf8');
const roots = (pem.match(/BEGIN CERTIFICATE/g) || []).length;
if (roots < 50) problems.push(`${bundle} holds only ${roots} roots`);
if (!pem.includes('ISRG Root X1')) problems.push(`${bundle} is missing ISRG Root X1 (Let's Encrypt)`);

if (problems.length) {
  for (const problem of problems) console.error(problem);
  process.exit(1);
}
console.log(`engine CA bundle ok: ${roots} roots for ${identifier} at ${expected}`);
