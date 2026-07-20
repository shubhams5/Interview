---

# React + Next.js Interview

Most backend engineers lose marks here because they either say "I only worked on backend" or try to fake advanced frontend knowledge.

Don't do that.

You should confidently explain the React work you've actually done while demonstrating solid fundamentals.

Interviewers usually ask

React

↓

Hooks

↓

Rendering

↓

Performance

↓

State Management

↓

Next.js

↓

Coding

---

# React

## Question

Why React?

### Expected Answer

"React is a component-based JavaScript library for building reusable and interactive user interfaces. It efficiently updates the UI using the Virtual DOM."

---

## Question

What is Virtual DOM?

### Expected Answer

"The Virtual DOM is a lightweight copy of the real DOM. React compares changes using a diffing algorithm and updates only the modified elements instead of re-rendering the entire page."

Interviewer Wants To Know

✔ Performance

✔ Rendering Process

---

## Question

Why is React fast?

### Expected Answer

"React minimizes expensive DOM operations by updating only the parts of the UI that have changed."

---

# Component

## Question

Functional Component vs Class Component?

### Expected Answer

"Functional components are simpler, support Hooks and are the recommended approach today. Class components were mainly used before Hooks."

Use Functional Components.

---

# Props vs State

Question

Difference?

### Expected Answer

Props

Read-only

Passed from parent

State

Managed inside component

Can change over time

---

# Hooks

## Question

What are Hooks?

### Expected Answer

"Hooks allow functional components to use React features like state, lifecycle methods and context."

---

## useState

Question

Why useState?

### Expected Answer

"useState is used to manage local component state."

Example

Counter

Form

Modal

---

## useEffect

Question

What is useEffect?

### Expected Answer

"useEffect performs side effects such as API calls, subscriptions or timers after rendering."

Common Uses

API Calls

Event Listeners

Timers

Cleanup

---

## Follow-up

How do you avoid infinite loops?

Expected Answer

"By using the dependency array correctly and avoiding unnecessary state updates inside useEffect."

---

## Cleanup Function

Question

Why Cleanup?

### Expected Answer

"It prevents memory leaks by removing subscriptions, event listeners or timers when the component unmounts."

---

## useMemo

Question

Why useMemo?

### Expected Answer

"useMemo memoizes expensive computed values so they aren't recalculated on every render."

Example

Large table filtering

Heavy calculations

---

## useCallback

Question

Why useCallback?

### Expected Answer

"useCallback memoizes a function reference to avoid unnecessary child component re-renders."

---

## Follow-up

Difference between useMemo and useCallback?

### Expected Answer

useMemo

Caches values.

useCallback

Caches functions.

---

# React.memo

Question

What is React.memo?

### Expected Answer

"React.memo prevents unnecessary re-rendering when component props haven't changed."

---

# Controlled Components

Question

Controlled vs Uncontrolled Components?

### Expected Answer

Controlled

Managed using React state.

Uncontrolled

Managed by the DOM using refs.

Most enterprise forms use controlled components.

---

# State Management

## Question

Context API vs Redux?

### Expected Answer

Context API

Simple global state.

Redux

Complex application state with predictable updates.

---

## Follow-up

When would you use Context?

Answer

Theme

Authentication

Language

Current User

Small shared state

---

# Keys

Question

Why Keys?

### Expected Answer

"Keys help React identify which list items have changed, improving rendering performance."

Never use array index if the list changes dynamically.

---

# Lifting State

Question

What is Lifting State Up?

### Expected Answer

"When multiple components need the same data, move the state to their closest common parent."

---

# React Performance

Question

How do you optimize React applications?

### Expected Answer

Memoization

Lazy Loading

Pagination

Virtualization

React.memo

useMemo

useCallback

Avoid unnecessary renders

Code Splitting

---

# Lazy Loading

Question

What is Lazy Loading?

### Expected Answer

"Components are loaded only when required instead of loading everything initially."

Benefit

Faster initial page load.

---

# Code Splitting

Question

What is Code Splitting?

### Expected Answer

"It divides the application into smaller bundles that are loaded on demand."

---

# Error Boundary

Question

What is Error Boundary?

### Expected Answer

"Error Boundaries catch rendering errors in React components and display a fallback UI."

---

# Next.js

## Question

Why Next.js?

### Expected Answer

"Next.js extends React by providing routing, Server Side Rendering, Static Site Generation, API routes and performance optimizations."

---

# SSR

Question

What is Server Side Rendering?

### Expected Answer

"The HTML is generated on the server for every request before being sent to the browser."

Advantages

SEO

Faster first paint

---

# CSR

Question

Client Side Rendering?

### Expected Answer

"The browser downloads JavaScript and React renders the UI on the client."

---

# SSG

Question

Static Site Generation?

### Expected Answer

"Pages are generated during build time and served as static files."

---

# ISR

Question

Incremental Static Regeneration?

### Expected Answer

"ISR allows static pages to be updated after deployment without rebuilding the entire application."

---

# Hydration

Question

What is Hydration?

### Expected Answer

"Hydration attaches React event handlers to HTML that was already rendered on the server."

---

# Routing

Question

How does routing work in Next.js?

### Expected Answer

"Next.js uses file-based routing where files inside the app/pages directory automatically become routes."

---

# API Routes

Question

Can Next.js create APIs?

### Expected Answer

"Yes. Next.js provides API Routes for lightweight backend endpoints, although larger applications usually use dedicated backend services like NestJS."

---

# Backend + React

Question

How do React and NestJS communicate?

### Expected Answer

"React calls backend REST APIs using HTTP. The backend processes requests, interacts with the database and returns JSON responses."

---

# Your React Experience

Question

How much React work have you done?

Expected Answer

"I've primarily worked on enterprise dashboards and management modules using React. My work includes integrating backend APIs, implementing business logic, building reusable components and optimizing performance."

Keep it honest.

---

# Common React Coding

Interviewer may ask

Counter

Todo

Search

API Fetch

Table

Pagination

Modal

Custom Hook

Debounce Search

Form Validation

Don't expect advanced UI questions in the first round.

---

# Rapid Fire

Q. Difference between state and props?

A.

Props are read-only.

State is mutable.

---

Q. Which Hook replaces componentDidMount?

A.

useEffect

---

Q. Which Hook stores mutable values without re-rendering?

A.

useRef

---

Q. Why use useRef?

A.

DOM access

Persist values

Focus inputs

---

Q. Does changing props re-render a component?

A.

Yes.

---

Q. Can useEffect run multiple times?

A.

Yes, depending on its dependency array.

---

Q. Empty dependency array?

A.

Runs once after initial render.

---

# Interview Revision

Revise

✔ Functional Components

✔ Props vs State

✔ useState

✔ useEffect

✔ useMemo

✔ useCallback

✔ useRef

✔ Context

✔ Redux

✔ Virtual DOM

✔ React.memo

✔ Lazy Loading

✔ Code Splitting

✔ SSR

✔ CSR

✔ SSG

✔ ISR

✔ Hydration

✔ Routing

✔ Performance Optimization

If you can confidently explain these with one or two examples from your current project, you'll comfortably handle React and Next.js questions in a senior full-stack first-round interview.

---