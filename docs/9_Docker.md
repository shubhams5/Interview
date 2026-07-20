---

# Docker + Kubernetes + CI/CD + Cloud

You are NOT interviewing for a DevOps Engineer role.

Interviewers only expect you to understand

✔ Deployment

✔ Containers

✔ Kubernetes Basics

✔ CI/CD

✔ Production Workflow

---

# Docker

## Question

Why Docker?

### Expected Answer

"Docker packages an application along with its dependencies into a container, ensuring it runs consistently across different environments."

Benefits

✔ Same environment everywhere

✔ Easy deployment

✔ Lightweight

✔ Faster onboarding

---

## Question

Image vs Container?

### Expected Answer

Image

Blueprint (Read Only)

Container

Running instance of an Image

Easy to Remember

Class → Image

Object → Container

---

## Question

What is Dockerfile?

### Expected Answer

"A Dockerfile is a script containing instructions to build a Docker image."

Common Commands

```dockerfile
FROM

WORKDIR

COPY

RUN

EXPOSE

CMD

ENTRYPOINT
```

Remember these.

---

## Question

Difference between CMD and ENTRYPOINT?

### Expected Answer

CMD

Provides default command.

Can be overridden.

ENTRYPOINT

Defines the main executable.

Harder to override.

---

## Question

Why Multi-stage Build?

### Expected Answer

"Multi-stage builds reduce the final image size by excluding build tools and unnecessary files."

Benefits

Smaller Image

Better Security

Faster Deployment

---

## Question

Volumes

### Expected Answer

"Docker Volumes persist data even when containers are recreated."

Examples

Database

Logs

Uploads

---

## Question

Bridge Network

### Expected Answer

"Bridge networking allows Docker containers on the same host to communicate."

---

## Docker Compose

Question

Why Docker Compose?

Expected Answer

"Docker Compose manages multiple containers using a single configuration file."

Example

React

↓

NestJS

↓

PostgreSQL

↓

Redis

Run together

---

# Kubernetes

Interview Tip

Don't try to explain Kubernetes internals.

Know only the architecture and core objects.

---

## Question

Why Kubernetes?

### Expected Answer

"Kubernetes automates deployment, scaling, load balancing and management of containerized applications."

---

## Question

What is Pod?

### Expected Answer

"A Pod is the smallest deployable unit in Kubernetes and usually contains one or more containers."

Remember

Application runs inside Pods.

---

## Question

Deployment

### Expected Answer

"A Deployment manages Pods and ensures the desired number of replicas are always running."

Benefits

Self Healing

Scaling

Rolling Updates

---

## Question

ReplicaSet

### Expected Answer

"ReplicaSet ensures the required number of Pod replicas remain running."

---

## Question

Service

### Expected Answer

"A Kubernetes Service provides a stable network endpoint for accessing Pods."

Without Service

Pod IP changes

Applications break

---

## Types of Services

ClusterIP

Internal

NodePort

External through Node

LoadBalancer

Cloud Load Balancer

Remember these three.

---

## Question

Ingress

### Expected Answer

"Ingress exposes HTTP and HTTPS routes to services and supports routing, SSL termination and load balancing."

---

## ConfigMap

Question

What is ConfigMap?

Expected Answer

"ConfigMap stores non-sensitive configuration outside the application."

Examples

URLs

Feature Flags

Environment Settings

---

## Secret

Question

Difference between ConfigMap and Secret?

Expected Answer

ConfigMap

General configuration

Secret

Sensitive information

Examples

Passwords

API Keys

JWT Secrets

Database Credentials

---

## Rolling Update

Question

What is Rolling Update?

Expected Answer

"Rolling Updates gradually replace old Pods with new Pods without downtime."

---

## Horizontal Pod Autoscaler

Question

What is HPA?

Expected Answer

"HPA automatically increases or decreases Pod replicas based on CPU or memory utilization."

---

# CI/CD

## Question

What is CI/CD?

### Expected Answer

CI

Continuous Integration

Automatically build and test code.

CD

Continuous Delivery/Deployment

Automatically deploy applications.

---

## Typical Pipeline

Developer Pushes Code

↓

Build

↓

Unit Tests

↓

Code Quality

↓

Docker Image

↓

Push Registry

↓

Deploy

↓

Smoke Test

Remember this flow.

---

## Question

What happens after Git Push?

Expected Answer

"Our CI pipeline builds the application, executes automated checks, creates the Docker image and deploys it to the target environment after validation."

Adjust this based on your project.

---

## Deployment Strategy

Question

How do you deploy safely?

Expected Answer

Rolling Update

Health Checks

Rollback

Monitoring

Logs

---

# Logging

Question

How do you monitor production?

Expected Answer

"I monitor application logs, API failures, response times and infrastructure metrics to identify issues quickly."

Mention tools only if you've actually used them.

---

# Health Checks

Question

Why Health Checks?

Expected Answer

"They help Kubernetes determine whether a container is healthy and should continue receiving traffic."

---

# Cloud

Since the JD mentions cloud, keep answers high level unless you've worked deeply with it.

---

## Question

Have you worked on Cloud?

Expected Answer

"I've worked with applications deployed in cloud environments and understand concepts like virtual machines, managed databases, object storage, container orchestration and CI/CD. My primary focus has been application development rather than cloud administration."

This is honest and strong.

---

## Common Cloud Services

Know these

Virtual Machine

Managed Database

Object Storage

Load Balancer

Container Service

Monitoring

Logging

Identity Management

---

## Azure (High Level)

Know

Azure VM

App Service

Azure Storage

Azure SQL

Azure Kubernetes Service (AKS)

Azure DevOps

---

## AWS (High Level)

Know

EC2

S3

RDS

ECS

EKS

Lambda

CloudWatch

IAM

---

## GCP (High Level)

Know

Compute Engine

Cloud Run

Cloud SQL

GKE

Cloud Storage

Cloud Logging

IAM

---

# Production Scenario

Question

Application suddenly stops responding.

What do you check?

Expected Answer

1. Application Logs

2. Recent Deployment

3. Database

4. CPU & Memory

5. Network

6. External Services

7. Restart if required

8. Root Cause Analysis

Always debug before restarting.

---

# Production Issue

Question

Docker container crashes repeatedly.

Expected Answer

Check

Application Logs

Memory Usage

Environment Variables

Database Connectivity

Health Checks

Container Exit Code

---

# Security

Question

How do you secure containers?

Expected Answer

Use minimal base images

Keep images updated

Don't run as root

Store secrets securely

Scan images

---

# Rapid Fire

Q. Can multiple containers run from one image?

A.

Yes.

---

Q. Can one Pod contain multiple containers?

A.

Yes.

---

Q. Why use Docker?

A.

Consistency.

---

Q. Why Kubernetes?

A.

Scaling and orchestration.

---

Q. Why CI/CD?

A.

Automation and faster delivery.

---

Q. Difference between VM and Container?

A.

VM has a full operating system.

Containers share the host OS kernel and are much lighter.

---

Q. Why Secrets?

A.

Never store passwords inside code or Docker images.

---

# Interview Revision

Revise these

✔ Docker Image

✔ Container

✔ Dockerfile

✔ CMD

✔ ENTRYPOINT

✔ Volumes

✔ Docker Compose

✔ Pod

✔ Deployment

✔ Service

✔ ConfigMap

✔ Secret

✔ Ingress

✔ Rolling Update

✔ HPA

✔ CI/CD Flow

✔ Azure Basics

✔ AWS Basics

✔ GCP Basics

✔ Health Checks

✔ Deployment Strategy

If you can confidently explain these concepts and relate them to your deployment experience, you'll satisfy what most first-round interviewers expect from a Senior Full Stack Engineer.

---