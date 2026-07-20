---

# NestJS + TypeScript Interview

This section is one of the most important.

Most senior backend interviews ask these questions.

Typical Flow

Why NestJS?

↓

Architecture

↓

Dependency Injection

↓

Modules

↓

Controllers

↓

Services

↓

Guards

↓

Interceptors

↓

Pipes

↓

Exception Filters

↓

TypeScript

---

# NestJS

## Question

Why NestJS?

### Expected Answer

"NestJS is an opinionated Node.js framework that provides a modular architecture, Dependency Injection, decorators and strong TypeScript support, making enterprise applications easier to maintain and scale."

### Interviewer Wants To Know

✔ Why not Express?

✔ Enterprise thinking

✔ Maintainability

---

## Follow-up

Why not Express?

### Expected Answer

"Express is minimal and flexible, but as applications grow it becomes difficult to maintain a consistent architecture. NestJS provides conventions, Dependency Injection and modularity which make large applications easier to manage."

---

## Question

What is Dependency Injection?

### Expected Answer

"Dependency Injection is a design pattern where dependencies are provided externally instead of being created inside a class."

Example

Instead of

```ts
const userService = new UserService();
```

NestJS

```ts
constructor(
    private readonly userService: UserService
) {}
```

Benefits

✔ Loose Coupling

✔ Easy Testing

✔ Better Maintainability

---

## Follow-up

Why is DI useful?

Answer

Reusable

Mocking

Testing

Less coupling

---

# Modules

Question

What is Module?

Expected Answer

"A Module groups related controllers, providers and services into a logical unit."

Example

UserModule

contains

UserController

UserService

UserRepository

---

# Controllers

Question

What is Controller?

Expected Answer

"Controllers receive incoming HTTP requests and delegate business logic to Services."

Controllers should remain thin.

Avoid writing business logic inside controllers.

---

# Services

Question

Why Services?

Expected Answer

"Services contain business logic and are reusable across controllers."

Interview Tip

Controllers

Receive Request

↓

Service

Business Logic

↓

Repository

Database

---

# Providers

Question

What are Providers?

Expected Answer

"Providers are classes managed by NestJS Dependency Injection container."

Examples

Services

Repositories

Factories

Helpers

---

# Middleware

Question

Middleware vs Guard?

Middleware

Runs before routing.

Used for

Logging

Authentication

Headers

Guards

Run after Middleware.

Used for Authorization.

Remember

Middleware

↓

Guard

↓

Interceptor

↓

Controller

---

# Guards

Question

What is Guard?

Expected Answer

"Guards determine whether a request is allowed to execute based on authentication or authorization."

Example

JWT Guard

Admin Guard

Role Guard

---

# Pipes

Question

What are Pipes?

Expected Answer

"Pipes validate and transform incoming request data before it reaches the controller."

Examples

ValidationPipe

ParseIntPipe

Custom Pipes

---

# ValidationPipe

Question

Why ValidationPipe?

Expected Answer

"It validates DTOs automatically and prevents invalid requests from reaching business logic."

---

# DTO

Question

What is DTO?

Expected Answer

"DTO (Data Transfer Object) defines the structure of incoming or outgoing data."

Example

```ts
class CreateUserDto {
   name:string;
   email:string;
}
```

Benefits

Validation

Consistency

Documentation

---

# Interceptors

Question

What is Interceptor?

Expected Answer

"Interceptors execute before and after controller methods. They are commonly used for logging, response transformation, caching and execution timing."

Real Examples

Response Mapping

Logging

Caching

Performance Metrics

---

# Exception Filters

Question

What are Exception Filters?

Expected Answer

"Exception Filters catch unhandled exceptions and return consistent error responses."

Benefits

Centralized Error Handling

Clean Code

Consistent Responses

---

# Lifecycle

Question

What lifecycle hooks have you used?

Expected Answer

"I've primarily worked with lifecycle methods like OnModuleInit for initialization tasks."

Other Hooks

OnApplicationBootstrap

OnModuleDestroy

BeforeApplicationShutdown

---

# Configuration

Question

How do you manage environment variables?

Expected Answer

"I use ConfigModule and ConfigService to load environment variables instead of hardcoding values."

Never hardcode

Passwords

Secrets

URLs

API Keys

---

# TypeScript

## Question

Why TypeScript?

Expected Answer

"TypeScript adds static typing, better IDE support and compile-time error checking, making applications easier to maintain."

---

## Question

Interface vs Type

Expected Answer

Interface

Designed for object contracts

Can be extended

Type

Supports unions

Intersections

Primitive aliases

Mapped types

Interview Tip

For object models

Use Interface

For advanced typing

Use Type

---

## Question

any vs unknown

Expected Answer

any

Disables type checking.

unknown

Type-safe.

Must be checked before use.

Always prefer unknown over any.

---

## Question

never

Expected Answer

"The never type represents values that never occur, such as functions that always throw exceptions."

Example

```ts
function throwError():never{
    throw new Error();
}
```

---

## Question

Generics

Expected Answer

"Generics allow writing reusable code while preserving type safety."

Example

```ts
function identity<T>(value:T):T{
   return value;
}
```

Benefits

Reusable

Type Safe

Flexible

---

## Question

Decorators

Expected Answer

"Decorators are metadata annotations used extensively in NestJS."

Examples

@Controller

@Get

@Post

@Injectable

@Module

@UseGuards

---

## Question

Enum

Expected Answer

"Enums define a fixed set of named constants."

Example

```ts
enum Role{
   ADMIN,
   USER
}
```

---

## Utility Types

Know these

Partial

Pick

Omit

Record

Readonly

Required

Common Interview Question.

---

## Optional Chaining

Question

What is Optional Chaining?

Expected Answer

"Optional Chaining prevents runtime errors by safely accessing nested properties."

Example

```ts
user?.address?.city
```

---

## Nullish Coalescing

Question

Difference between || and ??

Expected Answer

|| treats all falsy values as false.

?? only treats null and undefined as missing values.

---

## Type Assertion

Question

What is Type Assertion?

Expected Answer

"It tells TypeScript to treat a value as a specific type without changing the runtime behavior."

---

# Rapid Fire

Q. Does TypeScript run directly?

A.

No.

It compiles to JavaScript.

---

Q. Why compile?

A.

Browsers execute JavaScript.

---

Q. Does TypeScript improve runtime performance?

A.

No.

It improves developer productivity and reduces bugs.

---

Q. Can Interface extend Interface?

A.

Yes.

---

Q. Can Type extend Type?

A.

Using intersections.

---

# Common NestJS Architecture

```
Request

↓

Middleware

↓

Guard

↓

Interceptor (Before)

↓

Pipe

↓

Controller

↓

Service

↓

Repository

↓

Database

↓

Interceptor (After)

↓

Response
```

If you remember this flow, you'll answer many follow-up questions correctly.

---

# Interview Revision

Revise these

✔ Modules

✔ Controllers

✔ Services

✔ Providers

✔ Dependency Injection

✔ DTO

✔ Pipes

✔ Guards

✔ Interceptors

✔ Exception Filters

✔ ConfigModule

✔ Generics

✔ Interfaces

✔ Decorators

✔ Utility Types

✔ Optional Chaining

✔ Nullish Coalescing

This covers around 90% of the NestJS and TypeScript questions commonly asked in senior full-stack interviews.

---