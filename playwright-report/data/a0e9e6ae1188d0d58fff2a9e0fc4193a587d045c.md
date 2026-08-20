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
  - generic [ref=e2]:
    - generic [ref=e3]:
      - generic [ref=e4]:
        - img "Stellar Academy" [ref=e5]
        - heading "Stellar Academy" [level=1] [ref=e6]
        - paragraph [ref=e7]: Excellence in Every Classroom
      - generic [ref=e8]:
        - generic [ref=e9]: Attendance & exam tracking
        - generic [ref=e14]: Fee management & receipts
        - generic [ref=e19]: Timetable & study resources
        - generic [ref=e24]: Student & admin portals
      - paragraph [ref=e29]: © 2026 Stellar Academy
    - generic [ref=e31]:
      - generic [ref=e32]:
        - button "Student" [ref=e33]
        - button "Admin" [ref=e37]
      - heading "Student login" [level=2] [ref=e41]
      - paragraph [ref=e42]: Access your portal to view attendance, exams and fees.
      - generic [ref=e43]:
        - generic [ref=e44]:
          - generic [ref=e45]: Student email
          - textbox "Student email" [active] [ref=e46]:
            - /placeholder: student@institute.com
        - generic [ref=e47]:
          - generic [ref=e48]:
            - generic [ref=e49]: Password
            - link "Forgot password?" [ref=e50] [cursor=pointer]:
              - /url: /reset-password/request
          - generic [ref=e51]:
            - textbox "Password" [ref=e52]:
              - /placeholder: ••••••••
            - button "Show password" [ref=e53]
        - button "Sign in as Student" [ref=e57]
  - button "Open Next.js Dev Tools" [ref=e63] [cursor=pointer]
  - alert [ref=e67]
```