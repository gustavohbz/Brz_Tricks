import { test } from "node:test";
import { strict as assert } from "node:assert";
import {
  clearDomDesyncReloadFlag,
  isDomDesyncError,
  reloadOnceForDomDesync,
} from "./dom-desync";

/* O módulo lê window.sessionStorage e window.location; o teste coloca um stub no lugar. */
function stubWindow() {
  const previous = (globalThis as { window?: unknown }).window;
  const store = new Map<string, string>();
  const state = { reloads: 0 };
  (globalThis as { window?: unknown }).window = {
    sessionStorage: {
      getItem: (key: string) => (store.has(key) ? store.get(key)! : null),
      setItem: (key: string, value: string) => {
        store.set(key, value);
      },
      removeItem: (key: string) => {
        store.delete(key);
      },
    },
    location: {
      reload: () => {
        state.reloads += 1;
      },
    },
  };
  return {
    state,
    restore: () => {
      (globalThis as { window?: unknown }).window = previous;
    },
  };
}

const desync = new Error(
  "Failed to execute 'removeChild' on 'Node': The node to be removed is not a child of this node.",
);

test("recognizes the removeChild desync error", () => {
  assert.equal(isDomDesyncError(desync), true);
});

test("recognizes the insertBefore desync error", () => {
  assert.equal(isDomDesyncError(new Error("Failed to execute 'insertBefore' on 'Node'")), true);
});

test("does not treat ordinary errors as a DOM desync", () => {
  assert.equal(isDomDesyncError(new Error("Network request failed")), false);
  assert.equal(isDomDesyncError("Use um link válido de vídeo do YouTube."), false);
  assert.equal(isDomDesyncError(undefined), false);
});

test("reloads once for a desync error and never again", () => {
  const { state, restore } = stubWindow();
  try {
    assert.equal(reloadOnceForDomDesync(desync), true);
    assert.equal(state.reloads, 1);
    assert.equal(reloadOnceForDomDesync(desync), false);
    assert.equal(state.reloads, 1);
  } finally {
    restore();
  }
});

test("clearing the flag allows a new automatic reload", () => {
  const { state, restore } = stubWindow();
  try {
    assert.equal(reloadOnceForDomDesync(desync), true);
    clearDomDesyncReloadFlag();
    assert.equal(reloadOnceForDomDesync(desync), true);
    assert.equal(state.reloads, 2);
  } finally {
    restore();
  }
});

test("ordinary errors never reload the page", () => {
  const { state, restore } = stubWindow();
  try {
    assert.equal(reloadOnceForDomDesync(new Error("Network request failed")), false);
    assert.equal(state.reloads, 0);
  } finally {
    restore();
  }
});

test("a blocked storage shows the warning instead of reloading in a loop", () => {
  const previous = (globalThis as { window?: unknown }).window;
  (globalThis as { window?: unknown }).window = {
    sessionStorage: {
      getItem: () => {
        throw new Error("blocked");
      },
    },
    location: { reload: () => { throw new Error("should not reload"); } },
  };
  try {
    assert.equal(reloadOnceForDomDesync(desync), false);
  } finally {
    (globalThis as { window?: unknown }).window = previous;
  }
});
