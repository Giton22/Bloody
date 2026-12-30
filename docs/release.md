# How a release is made

For whoever maintains Bloody. GitHub builds everything from one commit of `main`. You start it, and you publish it.

## Each release

1. Write the new version into `core/version.blood`. That is the only place, and it has to be higher than every release before. Android gets its number from it: 1.2.3 becomes 100200399, and `node tools/phone.mjs 4` makes trial 4 of it with 100200304, so a release is always newer than its trials. Raise the version soon after a release, before the next trial.
2. Write into `docs/notes.md` what is new, and check that what it says about each platform is still true. Both go to `main`.
3. On GitHub, open Actions, Release, "Run workflow", on `main`. It stops at once if the version is not new or the key for Android is missing. Otherwise it builds and tests all platforms, which takes as long as the slowest of them.
4. Look at the draft under Releases. Nobody else sees it. Try the files that you can, at least the installer and the app on a phone. If something is wrong, delete the draft and begin again. Nothing has gone out.
5. Press "Publish release". That makes the tag, and the workflow Publish puts the image for servers into the registry, which takes a few minutes. If it fails, press "Re-run jobs" there. Until it is through, a new server builds the image itself.

If one platform fails, there is no draft at all.

| File | From |
| --- | --- |
| `Bloody-Setup.exe`, `Bloody.zip` | `tools/pack.ps1` and `tools/setup.mjs`, on Windows |
| `Bloody.dmg` | `tools/mac/build.sh`, on a Mac |
| `Bloody.apk` | `tools/phone.mjs`, signed in a job of its own |
| `bloody-server-amd64.tar.gz`, `bloody-server-arm64.tar.gz` | `server/Dockerfile`. The image that goes into the registry, also for a server without internet: `docker load -i FILE` |
| `checksums.txt` | The SHA-256 of all of them |

The gateway for Linux is in the image and is no file of its own, and neither is the program for the terminal, `bloody`. Both are built and tested each time.

## Once: the key for Android

Android installs an update only if it has the same key as the app before. Whoever loses the key can never update the app again, and whoever gets it can make a false one. So make it yourself, on your own computer, and give it to nobody:

```sh
keytool -genkeypair -keystore bloody-release.p12 -storetype PKCS12 -alias bloody -keyalg RSA -keysize 4096 -validity 20000 -dname "CN=Bloody"
```

`keytool` comes with every JDK, also the one of Android Studio. It asks for a password. Take a long one from your password manager.

1. **Back it up.** Put the file and the password into your password manager, and a second copy of the file somewhere else that is not this computer. Never put it into the repository.
2. **Make the environment.** On GitHub, Settings, Environments, New environment: `release`. Under "Deployment branches and tags" allow only `main`.
3. **Put it in.** Add two secrets to that environment, not to the repository. `ANDROID_KEYSTORE_PASSWORD` is the password. `ANDROID_KEYSTORE` is the file as text, which PowerShell puts into the clipboard with this:

   ```powershell
   [Convert]::ToBase64String([IO.File]::ReadAllBytes("bloody-release.p12")) | Set-Clipboard
   ```

4. Write down what the job "sign" prints as the SHA-256 of the certificate. It has to be the same in every release.

An app from `tools/phone.mjs` on your own computer has the key for trials, so it does not go over one from a release, nor the other way round. Take the old one off the phone first.

## Once: the image

After the first release, look at the end of the workflow Publish. If it says that only you can get the image, open the package `bloody` on your GitHub profile, Package settings, Change visibility, Public, and run the job again. This cannot be taken back.

## What is not signed

- **Windows.** Neither the program nor the installer is signed, so SmartScreen warns.
- **Mac.** The app is signed for nobody ("ad hoc") and Apple has not looked at it, so the first start needs "Open Anyway".

## What runs when

| Workflow | When | What it can change |
| --- | --- | --- |
| Check | Every push and every pull request | Nothing. It has no secrets |
| Mac | Every push to `main`, or by hand for any branch | Nothing. It keeps the disk image and pictures of it for people who are signed in at GitHub |
| Release | Only by hand, only on `main` | Makes a draft |
| Publish | When you publish a release | Puts the image into the registry |

Actions from outside are pinned to a commit, and Blood and the parts for the disk image are checked against their sums. A new version of Blood changes `workspace.blood`, the sums in `.github/actions/blood/action.yml` and those in `server/Dockerfile`. What Debian, the runners of GitHub and the Android SDK bring is taken as it comes.
