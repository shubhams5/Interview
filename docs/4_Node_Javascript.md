---

# JavaScript & Node.js Fundamentals

This is one of the most important sections.

Most Node.js interviews start here.

Typical flow

JavaScript

↓

Node.js

↓

NestJS

↓

Coding

Master these topics and you'll answer almost 70% of backend technical questions.

---

# JavaScript Execution

Question

How does JavaScript execute code?

Expected Answer

"JavaScript executes code synchronously on a single thread using the Call Stack. Asynchronous operations are delegated to browser APIs or libuv in Node.js, and completed callbacks are later pushed to the Event Loop."

Interviewer Wants To Know

✓ Single Thread

✓ Call Stack

✓ Event Loop

✓ Async execution

---

# Event Loop

Question

Explain Event Loop.

Expected Answer

"The Event Loop continuously checks whether the Call Stack is empty. When it becomes empty, it moves ready callbacks from callback queues to the Call Stack for execution."

Simple Flow

```

Call Stack

↓

Web APIs / libuv

↓

Callback Queue

↓

Event Loop

↓

Call Stack

```

---

# Interview Tip

Never say

"Node.js is multithreaded."

Correct Answer

"JavaScript execution is single-threaded.

Node.js uses libuv's thread pool for I/O operations."

---

# Follow-up

Why is Node.js fast?

Expected Answer

"Node.js doesn't block while waiting for I/O.

Instead it delegates I/O operations and continues executing other requests."

---

# Question

What is libuv?

Expected Answer

"libuv is the library responsible for asynchronous I/O in Node.js. It manages the Event Loop, thread pool, networking and file system operations."

---

# Follow-up

Which operations use Thread Pool?

Answer

File System

DNS

Compression

Crypto

Some native modules

---

# Question

What is Call Stack?

Expected Answer

"The Call Stack is the execution stack where JavaScript keeps track of function calls. It follows the Last In First Out (LIFO) principle."

---

# Execution Context

Question

What is Execution Context?

Expected Answer

"Execution Context is the environment in which JavaScript code executes. It contains variables, functions and the value of 'this'."

Types

Global

Function

Eval

---

# Hoisting

Question

Explain Hoisting.

Expected Answer

"Hoisting is JavaScript's behavior of moving declarations to the top of their scope before execution."

Remember

var

Initialized

undefined

let

Temporal Dead Zone

const

Temporal Dead Zone

---

# Follow-up

Why use let instead of var?

Answer

Block scoped

No accidental redeclaration

Avoids many bugs

---

# Closures

Question

Explain Closures.

Expected Answer

"A Closure allows an inner function to access variables from its outer scope even after the outer function has finished execution."

Example

```javascript
function counter() {
    let count = 0;

    return function () {
        return ++count;
    };
}

const c = counter();

console.log(c()); //1
console.log(c()); //2
```

Real Use Cases

Authentication

Caching

Private variables

Event handlers

---

# Follow-up

Where have you used closures?

Good Answer

"I've used closures while creating reusable utility functions and middleware where state needs to be preserved."

---

# Question

Difference between == and === ?

Expected Answer

==

Loose comparison

Performs type coercion

===

Strict comparison

Checks both value and type

Always prefer ===

---

# this Keyword

Question

Explain this.

Expected Answer

"'this' refers to the object that invokes the function. Its value depends on how the function is called."

Common Cases

Global

Object

Constructor

Arrow Function

Class

---

# Arrow Function

Question

Why Arrow Functions?

Expected Answer

"Arrow functions don't create their own 'this'. They inherit 'this' from the surrounding lexical scope."

---

# call apply bind

Question

Difference?

Expected Answer

call()

Immediately invokes function

Arguments individually

apply()

Immediately invokes

Arguments as array

bind()

Returns new function

Doesn't invoke immediately

---

# Promises

Question

What is Promise?

Expected Answer

"A Promise represents the eventual completion or failure of an asynchronous operation."

States

Pending

Fulfilled

Rejected

---

# Promise.all()

Question

Explain Promise.all()

Expected Answer

"It executes multiple promises in parallel and resolves only when all promises succeed. If one fails, the entire Promise.all() rejects."

Follow-up

Promise.allSettled()

Waits for every promise regardless of success or failure.

---

# Async Await

Question

How does async/await work?

Expected Answer

"'async' makes a function return a Promise. 'await' pauses execution of that function until the Promise resolves without blocking the Event Loop."

---

# Interview Tip

Never say

"await blocks JavaScript."

Correct

"It pauses only that async function.

The Event Loop continues processing other tasks."

---

# Error Handling

Question

How do you handle async errors?

Expected Answer

"I generally use try-catch with async/await and centralized exception handling in NestJS."

---

# setTimeout vs setImmediate

Question

Difference?

Expected Answer

"setTimeout executes after the specified delay.

setImmediate executes during the Event Loop's check phase after I/O callbacks."

---

# process.nextTick()

Question

Difference from setImmediate?

Expected Answer

"process.nextTick() executes before the Event Loop proceeds to the next phase.

It has higher priority than setImmediate()."

---

# Memory Leak

Question

What causes memory leaks?

Expected Answer

Common reasons

Global variables

Forgotten timers

Large caches

Event listeners

Unreleased references

---

# Garbage Collection

Question

How does JavaScript free memory?

Expected Answer

"JavaScript automatically performs garbage collection by removing objects that are no longer reachable."

---

# Debounce

Question

What is Debounce?

Expected Answer

"Debounce delays execution until the user stops triggering the event for a specified duration."

Real Example

Search Box

Auto Complete

---

# Throttle

Question

What is Throttle?

Expected Answer

"Throttle ensures a function executes at most once within a specified interval."

Real Example

Scroll Events

Resize Events

Mouse Movement

---

# Deep Copy

Question

Difference between Shallow Copy and Deep Copy?

Expected Answer

Shallow Copy

Copies first level only

Nested objects remain shared

Deep Copy

Creates completely independent copy including nested objects

---

# Common JavaScript Questions (Rapid Fire)

Q. Difference between null and undefined?

A.
undefined means value not assigned.
null means intentionally empty.

---

Q. What is Temporal Dead Zone?

A.
Time between entering scope and variable initialization using let or const.

---

Q. Difference between map and forEach?

A.
map returns a new array.
forEach returns undefined.

---

Q. Difference between filter and find?

A.
filter returns all matching elements.
find returns first matching element.

---

Q. Difference between slice and splice?

A.
slice doesn't modify original array.
splice modifies original array.

---

Q. What is destructuring?

A.
Extract values from arrays or objects into variables.

---

Q. What is spread operator?

A.
Copies or expands arrays/objects.

---

Q. What is rest operator?

A.
Collects remaining arguments into one array.

---

# Interview Revision

Revise these before interview

✔ Event Loop

✔ libuv

✔ Call Stack

✔ Execution Context

✔ Closures

✔ Hoisting

✔ Promise

✔ Async Await

✔ process.nextTick()

✔ setImmediate()

✔ Debounce

✔ Throttle

✔ call apply bind

✔ this

✔ Memory Leak

✔ Deep Copy

If you can explain these without hesitation, you'll comfortably clear the JavaScript fundamentals section of a senior Node.js interview.

---