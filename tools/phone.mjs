// Builds the app for Android phones without Gradle.
//   node tools/phone.mjs [TRIAL]    makes dist/bloody.apk. TRIAL is 1 to 98 and goes up, so that a phone takes each trial over the last
// Needs the Android SDK with one NDK, a JDK, and the source of the Blood version in workspace.blood. It fetches that
// source once from GitHub, or takes the folder in BLOOD_SOURCE. The key that signs the app lies in ~/.android and is the one for trials.
import { execFileSync } from "node:child_process"
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync } from "node:fs"
import { homedir } from "node:os"
import { delimiter, join } from "node:path"
import { codeOf, version as ours } from "./version.mjs"

const trial = process.argv[2] === undefined ? undefined : Number(process.argv[2])
if (trial !== undefined && !(Number.isInteger(trial) && trial > 0 && trial < 99)) throw new Error("A trial has a number from 1 to 98.")
const root = join(import.meta.dirname, "..")
const shell = join(root, "phone", "shell")
const out = join(root, "dist", "phone")
const windows = process.platform === "win32"
const run = (program, args, more = {}) => execFileSync(program, args, { stdio: "inherit", cwd: root, ...more })
const newest = (folder) => join(folder, readdirSync(folder).filter((name) => /^\d/.test(name)).sort((a, b) => a.localeCompare(b, "en", { numeric: true })).at(-1))

const sdk = process.env.ANDROID_HOME ?? join(homedir(), windows ? "AppData/Local/Android/Sdk" : "Android/Sdk")
if (!existsSync(sdk)) throw new Error("There is no Android SDK. Set ANDROID_HOME.")
const tools = newest(join(sdk, "build-tools"))
const platform = join(sdk, "platforms", "android-36", "android.jar")
const java = (name) => {
  for (const place of [process.env.JAVA_HOME && join(process.env.JAVA_HOME, "bin"), ...process.env.PATH.split(delimiter)]) {
    const file = place && join(place, windows ? `${name}.exe` : name)
    if (file && existsSync(file)) return file
  }
  throw new Error(`There is no ${name}. Set JAVA_HOME to a JDK.`)
}
const jar = (name, args) => run(java("java"), ["-cp", join(tools, "lib", name === "d8" ? "d8.jar" : "apksigner.jar"), ...(name === "d8" ? ["com.android.tools.r8.D8"] : ["com.android.apksigner.ApkSignerTool"]), ...args])
const tool = (name) => join(tools, windows ? `${name}.exe` : name)

// The parts of Blood in C and Java that belong to the same version as the compiler.
const version = readFileSync(join(root, "workspace.blood"), "utf8").match(/toolchain: "([^"]+)"/)[1]
let source = process.env.BLOOD_SOURCE
if (!source) {
  source = join(root, "dist", `blood-${version}`)
  if (!existsSync(source)) run("git", ["clone", "-q", "--depth", "1", "--branch", `v${version}`, "https://github.com/anomalyco/blood", source])
  // A tag can move. The lock names the commit that this version has for its other parts.
  const [, commit] = readFileSync(join(root, "package.lock"), "utf8").match(new RegExp(`refs/tags/v${version}"\\s+commit: "(\\w+)"`))
  if (execFileSync("git", ["-C", source, "rev-parse", "HEAD"], { encoding: "utf8" }).trim() !== commit) throw new Error(`${source} is not the Blood of package.lock.`)
}
const ui = join(source, "pkg", "ui")
rmSync(join(shell, "android"), { recursive: true, force: true })
mkdirSync(join(shell, "mac"), { recursive: true })
for (const name of ["ui_host_abi.h", "ui_host_abi_gen.h", "ui_clips.h", "ui_icons.h"]) cpSync(join(ui, name), join(shell, name))
cpSync(join(ui, "mac", "ui_types.h"), join(shell, "mac", "ui_types.h"))
cpSync(join(ui, "android", "AndroidApp.h"), join(shell, "android", "AndroidApp.h"))
cpSync(join(ui, "android", "host"), join(shell, "android", "host"), { recursive: true })

rmSync(out, { recursive: true, force: true })
for (const name of ["classes", "dex", "gen", "apk/lib/arm64-v8a", "fonts"]) mkdirSync(join(out, name), { recursive: true })
// A compiler that is set for this computer knows nothing of Android.
const env = { ...process.env, ANDROID_NDK_HOME: process.env.ANDROID_NDK_HOME ?? newest(join(sdk, "ndk")) }
delete env.BLOOD_CC
run("blood", ["build", "bloody.phone.shell", "--emit", "cdylib", "--target", "android-arm64", "-o", join(out, "apk", "lib", "arm64-v8a", "libbloody.so")], { env })

for (const name of readdirSync(join(root, "web", "assets"))) if (/\.ttf$|OFL\.txt$/.test(name)) cpSync(join(root, "web", "assets", name), join(out, "fonts", name))
cpSync(join(root, "docs", "licences.txt"), join(out, "fonts", "licences.txt"))
run(tool("aapt2"), ["compile", "--dir", join(root, "phone", "res"), "-o", join(out, "res.zip")])
run(tool("aapt2"), ["link", "-o", join(out, "bare.apk"), "-I", platform, "--manifest", join(root, "phone", "AndroidManifest.xml"), "--version-code", `${codeOf(trial)}`, "--version-name", trial ? `${ours}-trial${trial}` : ours, "--java", join(out, "gen"), "-A", join(out, "fonts"), "-0", "ttf", "-0", "so", join(out, "res.zip")])
const walk = (folder, end) => readdirSync(folder, { recursive: true }).filter((name) => name.endsWith(end)).map((name) => join(folder, name))
run(java("javac"), ["-nowarn", "-source", "17", "-target", "17", "-classpath", platform, "-d", join(out, "classes"), ...walk(join(ui, "android", "java"), ".java"), ...walk(join(root, "phone", "java"), ".java"), ...walk(join(out, "gen"), ".java")])
mkdirSync(join(out, "checks"))
run(java("javac"), ["-classpath", join(out, "classes"), "-d", join(out, "checks"), ...walk(join(root, "tools", "java"), ".java")])
run(java("java"), ["-classpath", `${join(out, "classes")}${delimiter}${join(out, "checks")}`, "app.bloody.ListsCheck"])
jar("d8", ["--release", "--min-api", "30", "--lib", platform, "--output", join(out, "apk"), ...walk(join(out, "classes"), ".class")])
run(java("jar"), ["--update", "--no-compress", "--file", join(out, "bare.apk"), "-C", join(out, "apk"), "."])
// 16 KB pages, which newer phones have.
run(tool("zipalign"), ["-f", "-P", "16", "4", join(out, "bare.apk"), join(out, "even.apk")])
const key = join(homedir(), ".android", "debug.keystore")
mkdirSync(join(homedir(), ".android"), { recursive: true })
if (!existsSync(key)) run(java("keytool"), ["-genkeypair", "-keystore", key, "-storepass", "android", "-keypass", "android", "-alias", "androiddebugkey", "-keyalg", "RSA", "-validity", "10000", "-dname", "CN=Android Debug,O=Android,C=US"])
jar("apksigner", ["sign", "--ks", key, "--ks-pass", "pass:android", "--out", join(root, "dist", "bloody.apk"), join(out, "even.apk")])
console.log("dist/bloody.apk")
