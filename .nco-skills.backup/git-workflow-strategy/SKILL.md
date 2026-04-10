name: git-workflow-strategy
description: Provides guidance on Git workflows and branching strategies.
category: development
version: 1.0.0
author: NCO AI Generator
license: Apache-2.0
triggers: git|branch|workflow|merge|rebase|strategy
---

# Git Workflow and Branching Strategy

This skill offers expert guidance on common Git workflows like Git Flow and GitHub Flow. It provides best practices for branching, merging, and maintaining a clean project history, helping teams collaborate more effectively.

## When to Use This Skill

Use this skill when you need to:
- Decide on a branching model for a new or existing project.
- Manage feature branches, hotfixes, and release cycles.
- Understand the trade-offs between merging and rebasing.

## Overview

This skill acts as a reference for implementing robust Git practices. It helps teams collaborate more effectively by standardizing how they use Git for version control, ensuring code quality and a streamlined development process. By providing clear models and commands, it reduces confusion and prevents common version control problems.

## Key Guidelines

### 1. Choose a Workflow Model
Select a standard workflow that fits your project's release cycle.
- **Git Flow**: Ideal for projects with scheduled releases. It uses long-running `main` and `develop` branches, with supporting branches for features, releases, and hotfixes.
- **GitHub Flow**: A simpler model ideal for continuous deployment. The `main` branch is always deployable, and new work is done in feature branches that are merged back into `main` after review.

### 2. Use Descriptive Branch Names
Adopt a consistent naming convention for branches to improve clarity.
- **Features**: `feature/user-authentication`
- **Hotfixes**: `hotfix/login-bug-fix`
- **Releases**: `release/v1.2.0`

## Examples

### Example 1: Basic (GitHub Flow)
```bash
# 1. Create a new feature branch from main
git checkout -b new-feature main

# 2. Make changes and commit them
git add .
git commit -m "feat: Implement the new feature"

# 3. Push the branch and open a Pull Request
git push origin new-feature
```

### Example 2: Advanced (Git Flow Feature)
```bash
# 1. Start a new feature from the 'develop' branch
git checkout develop
git checkout -b feature/next-big-thing

# 2. Work on the feature and commit changes
git add .
git commit -m "feat: Add core logic for the next big thing"

# 3. Merge the feature back into 'develop' when complete
git checkout develop
git merge --no-ff feature/next-big-thing
```

## Best Practices
- Keep branches short-lived to minimize merge conflicts.
- Pull frequently from the base branch (e.g., `main` or `develop`) to stay up-to-date.
- Write clear, conventional commit messages.
- Use Pull/Merge Requests for code review before merging.

## Common Pitfalls
- Force-pushing (`git push -f`) to shared branches can overwrite history for other collaborators.
- Letting feature branches diverge too far from the main branch, leading to complex merge conflicts.

## Related Skills
- conventional-commits
- pull-request-reviewer
- code-review-guidelines

## References
- [A successful Git branching model by Vincent Driessen](https://nvie.com/posts/a-successful-git-branching-model/)
- [Understanding the GitHub flow](https://guides.github.com/introduction/flow/)
