# Debounce function

## Problem

Implement a debounce function that delays invoking `fn` until after `wait` ms have elapsed since the last call.

## Constraints

- Preserve `this` and arguments
- Support leading/trailing options optional

## Examples

```js
const d = debounce(() => console.log("x"), 100);
d();
d();
// logs once
```

## Solution

```js
function debounce(fn, wait) {
  let t;
  return function (...args) {
    clearTimeout(t);
    t = setTimeout(() => fn.apply(this, args), wait);
  };
}
```
