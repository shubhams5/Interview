# Table of Contents

- [1. What is a closure](#1)
- [2. What is hoisting](#2)

<!-- QUESTIONS_START -->

1. ### What is a closure

   A closure is a function that remembers its lexical scope.

   ```javascript
   function outer() {
     const x = 1;
     return () => x;
   }
   ```

   Nested notes:

   1. **Inner detail:** still part of the answer, not a new question.
   2. **Another detail:** keeps going.

2. ### What is hoisting

   Hoisting moves declarations to the top of their scope.

## How do you compare == and ===

Loose equality coerces types; strict does not.

| Op  | Coercion |
| --- | -------- |
| ==  | yes      |
| === | no       |

**Question:** What is an IIFE

Immediately invoked function expression.

```js
(function () {
  console.log("hi");
})();
```

### Coding Exercise

#### 1. What is the output of below code

```javascript
console.log(typeof null);
```

<details><summary><b>Answer</b></summary>
<p>

##### Answer: object

`typeof null` is `"object"` for legacy reasons.

</p>
</details>

#### 2. What is the output of below code

```javascript
console.log([] + []);
```

<details><summary><b>Answer</b></summary>
<p>

##### Answer: empty string

Array ToPrimitive yields empty strings; `+` concatenates.

</p>
</details>
