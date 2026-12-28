import assert from "node:assert/strict";
import test from "node:test";
import { load } from "./helpers.mjs";

test("repeated file changes faster than 500ms do not starve retry or keep widget loading", async () => {
  let state;
  let effectCleanup;
  const watchers = [];
  const stateHistory = [];

  const reactMock = {
    useState(initial) {
      if (state === undefined) {
        state = typeof initial === "function" ? initial() : initial;
      }
      return [
        state,
        (updater) => {
          state = typeof updater === "function" ? updater(state) : updater;
          stateHistory.push(state);
        },
      ];
    },
    useRef(initial) {
      return { current: initial };
    },
    useCallback(fn) {
      return fn;
    },
    useEffect(fn) {
      effectCleanup = fn();
    },
  };

  // Capture two separate useState slots (readQuotas and widget state).
  const slots = [];
  let cursor = 0;
  reactMock.useState = (initial) => {
    const idx = cursor++;
    if (!(idx in slots)) {
      slots[idx] = typeof initial === "function" ? initial() : initial;
    }
    return [
      slots[idx],
      (updater) => {
        slots[idx] =
          typeof updater === "function" ? updater(slots[idx]) : updater;
        if (idx === 1) stateHistory.push(slots[idx]);
      },
    ];
  };

  let reads = 0;
  const widgetModule = load("widgets/magpie-quotas", {
    react: reactMock,
    "react/jsx-runtime": {
      jsx: (type, props) => ({ type, props }),
      jsxs: (type, props) => ({ type, props }),
    },
    "@raycast/api": {
      Action: () => null,
      ActionPanel: () => null,
      Color: {
        SecondaryText: "secondary",
        Red: "red",
        Orange: "orange",
        Green: "green",
      },
      Icon: { ArrowClockwise: "refresh", AppWindow: "app", Plug: "plug" },
      Widget: {
        Gauges: Object.assign(() => null, {
          Variant: { Ring: "ring" },
          Item: () => null,
        }),
        EmptyState: () => null,
      },
      getPreferenceValues: () => ({ quotaDisplayMode: "remaining" }),
    },
    "node:fs": {
      existsSync: () => true,
      watch(_dir, listener) {
        watchers.push(listener);
        return { close() {} };
      },
    },
    "../lib/icons": {
      resolveProviderIcons: async () => new Map(),
    },
    "../lib/magpie": {
      MAGPIE_CACHE_DIR: "/cache",
      MAGPIE_CONFIG_DIR: "/config",
      createQuotaReader: () => () => {
        reads++;
        return {
          hasConfigDir: true,
          needsRetry: true,
          items: [
            {
              id: "ok",
              name: "OK",
              kind: "percentage",
              value: "80%",
              isStale: false,
              tooltip: "Updated",
            },
            {
              id: "bad",
              name: "Bad",
              kind: "unknown",
              value: "—",
              isStale: true,
              tooltip: "Invalid",
            },
          ],
        };
      },
    },
  });

  // Mount widget once; trigger file events every 350ms (slower than 300ms debounce,
  // faster than 500ms retry) which previously cancelled retry indefinitely.
  widgetModule.default();
  assert.ok(watchers.length > 0);
  const flood = setInterval(() => {
    watchers[0]("change", "quotas.json");
  }, 350);

  try {
    await new Promise((resolve) => setTimeout(resolve, 900));
  } finally {
    clearInterval(flood);
    effectCleanup?.();
  }

  assert.ok(
    stateHistory.some(
      (s) => s.isLoading === false && s.snapshot?.items.length === 2,
    ),
    `Expected widget to finish loading despite rapid file changes, got ${JSON.stringify(stateHistory)}`,
  );
  assert.ok(reads >= 2);
});

test("account switch during icon loading never commits the previous account snapshot", async () => {
  const slots = [];
  let cursor = 0;
  let effectCleanup;
  const watchers = [];
  const stateHistory = [];

  const reactMock = {
    useState(initial) {
      const idx = cursor++;
      if (!(idx in slots)) {
        slots[idx] = typeof initial === "function" ? initial() : initial;
      }
      return [
        slots[idx],
        (updater) => {
          slots[idx] =
            typeof updater === "function" ? updater(slots[idx]) : updater;
          if (idx === 1) stateHistory.push(slots[idx]);
        },
      ];
    },
    useRef(initial) {
      return { current: initial };
    },
    useCallback(fn) {
      return fn;
    },
    useEffect(fn) {
      effectCleanup = fn();
    },
  };

  let currentAccount = "account-a";
  let releaseIcons;
  const iconBarrier = new Promise((resolve) => {
    releaseIcons = resolve;
  });

  const widgetModule = load("widgets/magpie-quotas", {
    react: reactMock,
    "react/jsx-runtime": {
      jsx: (type, props) => ({ type, props }),
      jsxs: (type, props) => ({ type, props }),
    },
    "@raycast/api": {
      Action: () => null,
      ActionPanel: () => null,
      Color: {
        SecondaryText: "secondary",
        Red: "red",
        Orange: "orange",
        Green: "green",
      },
      Icon: { ArrowClockwise: "refresh", AppWindow: "app", Plug: "plug" },
      Widget: {
        Gauges: Object.assign(() => null, {
          Variant: { Ring: "ring" },
          Item: () => null,
        }),
        EmptyState: () => null,
      },
      getPreferenceValues: () => ({ quotaDisplayMode: "remaining" }),
    },
    "node:fs": {
      existsSync: () => true,
      watch(_dir, listener) {
        watchers.push(listener);
        return { close() {} };
      },
    },
    "../lib/icons": {
      resolveProviderIcons: async (items) => {
        await iconBarrier;
        return new Map(items.map((item) => [item.id, `${item.id}-icon`]));
      },
    },
    "../lib/magpie": {
      MAGPIE_CACHE_DIR: "/cache",
      MAGPIE_CONFIG_DIR: "/config",
      createQuotaReader: () => () => ({
        hasConfigDir: true,
        needsRetry: false,
        items: [
          {
            id: "openai",
            name: "OpenAI",
            kind: "percentage",
            value: currentAccount === "account-a" ? "90%" : "25%",
            isStale: false,
            tooltip: currentAccount,
          },
        ],
      }),
    },
  });

  widgetModule.default();
  // Switch account while icons are still loading (even before 300ms debounce fires).
  currentAccount = "account-b";
  watchers[1]("change", "providers-state.json");
  releaseIcons();

  try {
    await new Promise((resolve) => setTimeout(resolve, 50));
  } finally {
    effectCleanup?.();
  }

  assert.ok(stateHistory.length >= 1);
  assert.equal(stateHistory[0].isLoading, false);
  assert.equal(stateHistory[0].snapshot.items[0].value, "25%");
  assert.equal(stateHistory[0].snapshot.items[0].tooltip, "account-b");
});
