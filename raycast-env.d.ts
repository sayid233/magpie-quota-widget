/// <reference types="@raycast/api">

/* 🚧 🚧 🚧
 * This file is auto-generated from the extension's manifest.
 * Do not modify manually. Instead, update the `package.json` file.
 * 🚧 🚧 🚧 */

/* eslint-disable @typescript-eslint/ban-types */

type ExtensionPreferences = {}

/** Preferences accessible in all the extension's commands */
declare type Preferences = ExtensionPreferences

declare namespace Preferences {
  namespace Widgets {
    export type MagpieQuotas = ExtensionPreferences & {
  /** Percentage Display Mode - Choose whether percentage quotas show remaining or used amount */
  "quotaDisplayMode": "remaining" | "used"
}
  }
}


