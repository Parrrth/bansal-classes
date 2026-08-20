# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: admin-smoke.spec.ts >> Admin smoke >> can open attendance and exams without errors
- Location: tests/e2e/admin-smoke.spec.ts:5:7

# Error details

```
Test timeout of 60000ms exceeded while setting up "adminPage".
```

# Page snapshot

```yaml
- generic [ref=e1]:
  - generic [ref=e3]:
    - generic [ref=e4]:
      - img "Stellar Academy" [ref=e5]
      - heading "Stellar Academy" [level=1] [ref=e6]
      - paragraph [ref=e7]: Excellence in Every Classroom
    - generic [ref=e8]:
      - generic [ref=e9]:
        - button "Student" [ref=e10]
        - button "Admin" [ref=e14]
      - heading "Student login" [level=2] [ref=e18]
      - paragraph [ref=e19]: Access your portal to view attendance, exams and fees.
      - generic [ref=e20]:
        - generic [ref=e21]:
          - generic [ref=e22]: Student email
          - textbox "Student email" [active] [ref=e23]:
            - /placeholder: student@institute.com
        - generic [ref=e24]:
          - generic [ref=e25]:
            - generic [ref=e26]: Password
            - link "Forgot password?" [ref=e27] [cursor=pointer]:
              - /url: /reset-password/request
          - generic [ref=e28]:
            - textbox "Password" [ref=e29]:
              - /placeholder: ••••••••
            - button "Show password" [ref=e30]
        - button "Sign in as Student" [ref=e34]
  - button "Open Next.js Dev Tools" [ref=e40] [cursor=pointer]
  - alert [ref=e44]
```