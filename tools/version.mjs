// The version of Bloody, from core/version.blood. Whatever builds something imports it from here.
//   node tools/version.mjs [TAG...]     prints it. With the tags of older releases it fails unless it is newer than all of them
import { readFileSync } from "node:fs";
import { join } from "node:path";
import assert from "node:assert/strict";

const read = (file) => readFileSync(join(import.meta.dirname, "..", file), "utf8");
export const version = read("core/version.blood").match(/VERSION: str = "(\d+\.\d{1,3}\.\d{1,3})"/)?.[1];
assert(version, "core/version.blood needs three numbers, such as 1.2.3");
const count = (text) => text.split(".").reduce((sum, one) => sum * 1000 + Number(one), 0);
/** The number by which Android knows what is newer. A version has 1 to 98 for its trials, and its release has 99, above all of them. */
export const codeOf = (trial = 99) => count(version) * 100 + trial;
assert(codeOf() <= 2100000000, "Android takes no version above 20.999.999");

for (const member of JSON.parse(read("workspace.blood").match(/members:\s*(\[[^\]]*\])/)[1].replace(/,\s*\]/, "]")))
  assert(!/^\s*version:/m.test(read(`${member}/package.blood`)), `${member}/package.blood has a version of its own. It stands only in core/version.blood`);
assert(!/android:version(Code|Name)/.test(read("phone/AndroidManifest.xml")), "phone/AndroidManifest.xml has a version of its own. tools/phone.mjs puts it in");

if (process.argv[1] === import.meta.filename) {
  for (const tag of process.argv.slice(2)) {
    const old = tag.match(/^v(\d+\.\d+\.\d+)$/)?.[1];
    assert(!old || count(old) < count(version), `${version} is not newer than ${tag}. Change core/version.blood`);
  }
  console.log(version);
}
