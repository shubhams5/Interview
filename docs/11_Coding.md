---

# Coding Round Cheat Sheet

The interviewer is NOT expecting competitive programming.

They evaluate

✔ Problem Solving

✔ Communication

✔ Clean Code

✔ Edge Cases

✔ Time Complexity

✔ JavaScript Knowledge

Always follow this process.

Understand Problem

↓

Ask Clarifying Questions

↓

Explain Approach

↓

Write Code

↓

Dry Run

↓

Discuss Complexity

Never start coding immediately.

---

# JavaScript Coding

## Reverse String

Question

Reverse a string.

```javascript
function reverseString(str) {
    return str.split("").reverse().join("");
}
```

Time Complexity

O(n)

Follow-up

Can you do it without reverse()?

```javascript
function reverseString(str) {
    let result = "";

    for (let i = str.length - 1; i >= 0; i--) {
        result += str[i];
    }

    return result;
}
```

---

# Palindrome

Question

Check if string is palindrome.

```javascript
function isPalindrome(str) {
    return str === str.split("").reverse().join("");
}
```

Follow-up

Ignore spaces

Ignore case

---

# Two Sum

```javascript
function twoSum(nums, target) {
    const map = new Map();

    for (let i = 0; i < nums.length; i++) {
        const diff = target - nums[i];

        if (map.has(diff)) {
            return [map.get(diff), i];
        }

        map.set(nums[i], i);
    }

    return [];
}
```

Time

O(n)

Interview Tip

Always use HashMap.

---

# Remove Duplicates

```javascript
const unique = [...new Set(arr)];
```

Explain

Set stores unique values.

---

# Flatten Array

```javascript
const result = arr.flat(Infinity);
```

Follow-up

Without flat()

```javascript
function flatten(arr) {
    let result = [];

    for (const item of arr) {
        if (Array.isArray(item))
            result.push(...flatten(item));
        else
            result.push(item);
    }

    return result;
}
```

---

# Debounce

Most Asked React Question.

```javascript
function debounce(fn, delay) {
    let timer;

    return function (...args) {
        clearTimeout(timer);

        timer = setTimeout(() => {
            fn.apply(this, args);
        }, delay);
    };
}
```

Use Cases

Search

Autocomplete

API Calls

---

# Throttle

```javascript
function throttle(fn, delay) {

    let waiting = false;

    return (...args) => {

        if (waiting) return;

        fn(...args);

        waiting = true;

        setTimeout(() => {
            waiting = false;
        }, delay);
    };
}
```

Use Cases

Scroll

Resize

Mouse Move

---

# Deep Clone

Modern

```javascript
const copy = structuredClone(obj);
```

Older

```javascript
JSON.parse(JSON.stringify(obj))
```

Mention

Fails for

Date

Map

Function

---

# Group By

```javascript
const grouped = users.reduce((acc, user) => {

    acc[user.city] ??= [];

    acc[user.city].push(user);

    return acc;

}, {});
```

---

# Promise.all

Question

Implement API calls in parallel.

```javascript
const [users, posts] = await Promise.all([
    getUsers(),
    getPosts()
]);
```

Follow-up

Difference

Promise.allSettled()

Waits for every Promise.

---

# Async Retry

```javascript
async function retry(fn, retries = 3) {

    while (retries--) {

        try {
            return await fn();
        }
        catch (e) {

            if (!retries)
                throw e;

        }

    }

}
```

---

# SQL Coding

Second Highest Salary

```sql
SELECT MAX(salary)
FROM employee
WHERE salary <
(
SELECT MAX(salary)
FROM employee
);
```

---

Find Duplicate Emails

```sql
SELECT email,
COUNT(*)

FROM users

GROUP BY email

HAVING COUNT(*) > 1;
```

---

Top 5 Salaries

```sql
SELECT *

FROM employee

ORDER BY salary DESC

LIMIT 5;
```

---

Employees Without Department

```sql
SELECT *

FROM employee e

LEFT JOIN department d

ON e.department_id = d.id

WHERE d.id IS NULL;
```

---

ROW_NUMBER()

```sql
SELECT

ROW_NUMBER() OVER(
ORDER BY salary DESC
)

FROM employee;
```

Remember

ROW_NUMBER

Unique Ranking

RANK

Skips Numbers

DENSE_RANK

No Gaps

---

# Node.js Coding

JWT Middleware

```javascript
const jwt = require("jsonwebtoken");

function auth(req, res, next) {

    const token = req.headers.authorization?.split(" ")[1];

    if (!token)
        return res.status(401).send();

    try {

        req.user = jwt.verify(token, process.env.JWT_SECRET);

        next();

    }
    catch {

        res.status(401).send();

    }

}
```

---

Pagination API

```javascript
const page = Number(req.query.page || 1);

const limit = Number(req.query.limit || 10);

const skip = (page - 1) * limit;
```

---

Express Error Middleware

```javascript
app.use((err, req, res, next) => {

    console.error(err);

    res.status(500).json({
        message: "Internal Server Error"
    });

});
```

If using NestJS

Mention

Global Exception Filter

---

# React Coding

API Fetch

```javascript
useEffect(() => {

    fetchUsers();

}, []);
```

---

Search

Expected Approach

Input

↓

Debounce

↓

API

↓

Display Results

---

Todo

Know

Add

Delete

Update

Complete

Interviewers love Todo.

---

Custom Hook

```javascript
function useCounter() {

    const [count, setCount] = useState(0);

    const increment = () => setCount(c => c + 1);

    return { count, increment };

}
```

---

# Coding Tips

Always

Explain first.

Don't silently code.

Example

"I'm going to use a HashMap because it gives O(1) lookup."

Interviewers love this.

---

# Complexity

Always mention.

Time Complexity

Space Complexity

Even if interviewer doesn't ask.

---

# Common Follow-up

Can this be optimized?

Any edge cases?

Empty Array?

Null?

Duplicates?

Large Input?

Memory Usage?

Concurrency?

Prepare for these.

---

# If You Get Stuck

Say

"I have one approach in mind. Let me implement that first, then we can optimize it."

Much better than sitting silently.

---

# Rapid Coding Questions

Reverse String

Palindrome

Fibonacci

Factorial

Prime Number

Merge Arrays

Remove Duplicates

Two Sum

Flatten Array

Deep Clone

Debounce

Throttle

Group By

Promise.all

Array Chunking

Find Missing Number

Binary Search

Sort Objects

Count Frequency

Reverse Linked List (basic concept)

Know these.

---

# Final Coding Checklist

✔ Think before coding

✔ Clarify input

✔ Explain approach

✔ Write clean code

✔ Dry run

✔ Mention complexity

✔ Discuss edge cases

✔ Suggest optimization

Remember:

A correct approach with clear communication often scores better than rushing to code the shortest solution.

---