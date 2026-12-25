# Issues to fix in genai-blood

Found while building Bloody, with genai-blood at `bffabc3` and Blood 0.0.22 on Windows 11.
Nothing in genai-blood has been changed yet.

## 1. The package cannot be used as a Git dependency

`blood pkg lock` succeeds, then `blood check` refuses 76 definitions with `service_wiring`:

> `genai.execute_batch` needs `std.tasks.Tasks` (`.Scheduler`), which its external package was not granted

`package.blood` declares `caps: [.Process, .Clock]`, but the code needs three more: `.Scheduler` (51 errors), `.Random` (24) and `.Env` (1, the `Curl` layer reads `SystemRoot`).
The library's own tests hide this, because `test_caps` grants `.Scheduler` and `.Random`, and workspace members are not held to the rule.

**Reproduce.** Run `blood pkg lock` and `blood check` on a package that has a `main` using `genai.Model` and this manifest:

```blood
Package {
    name: "probe"
    entry: "probe.main"
    toolchain: "0.0.22"
    grants: [Grant { via: ["genai", "schedule"], caps: [.Clock] }]
    deps: [Dep {
        name: "genai"
        source: .Git { url: "https://github.com/Giton22/genai-blood", rev: "bffabc36c0c17aa7bb0f7fc4c7c09f511bd5b3c8" }
        caps: [.Process, .Clock]
    }]
}
```

**Fix.** In genai-blood's `package.blood`:

```blood
caps: [.Process, .Clock, .Scheduler, .Random, .Env]
```

The consumer lists the same five in its `Dep`. With both changes the same program checks without errors. This was tried on a scratch copy of the library. genai-blood's own tests were not run with the change.

A check from outside the workspace in CI would catch this kind of gap.

**In Bloody after the fix:** replace the submodule in `vendor/genai-blood` with a Git dependency.

## 2. The README does not cover use from outside a workspace

It only describes adding the package as a workspace member with `caps: [.Process, .Clock]`. Once issue 1 is fixed, it should show the Git dependency, the five capabilities and this line, which `blood pkg lock` asks for:

```blood
grants: [Grant { via: ["genai", "schedule"], caps: [.Clock] }]
```

## 3. A `Model` cannot be shared with another thread

Using a `genai.Model` inside `fork` is refused with `worker_violation`. A server that runs turns on worker threads has to build a new `Model` in each one.

The cause is `Provider.Custom { adapter: Adapter }`. `Adapter` holds the function values `encode` and `decode`. An `Adapter` alone is refused in the same way, and `GatewaySettings`, the other nested type, is accepted.

**Possible fix.** Keep function values out of `Model`, for example by naming the adapter in `Provider.Custom` and passing the functions separately. That changes the public API, so it is a design choice. None of this has been tried.

**In Bloody today:** `Config.model_with_key` builds the model inside each worker.
