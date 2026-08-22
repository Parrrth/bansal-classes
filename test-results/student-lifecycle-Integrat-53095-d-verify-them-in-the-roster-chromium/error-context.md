# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: student-lifecycle.spec.ts >> Integration: Student Lifecycle >> Admin can create a new student and verify them in the roster
- Location: tests/e2e/student-lifecycle.spec.ts:4:7

# Error details

```
Test timeout of 30000ms exceeded.
```

```
Error: locator.click: Target page, context or browser has been closed
Call log:
  - waiting for getByRole('button', { name: /Create Student/i })

```

# Page snapshot

```yaml
- generic [active] [ref=f1e1]:
  - button "Open Next.js Dev Tools" [ref=f1e7] [cursor=pointer]
  - alert [ref=f1e11]
  - generic [ref=f1e12]:
    - complementary [ref=f1e13]:
      - generic [ref=f1e14]:
        - img "Stellar Academy" [ref=f1e15]
        - generic [ref=f1e16]:
          - paragraph [ref=f1e17]: Stellar Academy
          - paragraph [ref=f1e18]: admin Portal
      - navigation [ref=f1e19]:
        - link "Dashboard" [ref=f1e20] [cursor=pointer]:
          - /url: /dashboard/admin
        - link "Students" [ref=f1e28] [cursor=pointer]:
          - /url: /dashboard/admin/students
        - link "Batches" [ref=f1e36] [cursor=pointer]:
          - /url: /dashboard/admin/batches
        - link "Attendance" [ref=f1e42] [cursor=pointer]:
          - /url: /dashboard/admin/attendance
        - link "Exams & Results" [ref=f1e48] [cursor=pointer]:
          - /url: /dashboard/admin/exams
        - link "Fees" [ref=f1e54] [cursor=pointer]:
          - /url: /dashboard/admin/fees
        - link "Timetable" [ref=f1e59] [cursor=pointer]:
          - /url: /dashboard/admin/timetable
        - link "Announcements Has urgent alerts" [ref=f1e64] [cursor=pointer]:
          - /url: /dashboard/admin/announcements
          - generic [ref=f1e70]: Announcements
          - generic "Has urgent alerts" [ref=f1e71]
        - link "Enquiries" [ref=f1e72] [cursor=pointer]:
          - /url: /dashboard/admin/enquiries
        - link "Grievances" [ref=f1e77] [cursor=pointer]:
          - /url: /dashboard/admin/grievances
        - link "Resources" [ref=f1e82] [cursor=pointer]:
          - /url: /dashboard/admin/resources
        - link "Accounts" [ref=f1e87] [cursor=pointer]:
          - /url: /dashboard/admin/student-accounts
        - link "Subjects" [ref=f1e93] [cursor=pointer]:
          - /url: /dashboard/admin/subjects
        - link "Page Editor" [ref=f1e99] [cursor=pointer]:
          - /url: /admin/cms
        - link "Admin Team" [ref=f1e104] [cursor=pointer]:
          - /url: /admin/team
        - link "Superadmin" [ref=f1e112] [cursor=pointer]:
          - /url: /admin/superadmin
        - link "Settings" [ref=f1e118] [cursor=pointer]:
          - /url: /dashboard/admin/settings
      - generic [ref=f1e124]:
        - generic [ref=f1e125]:
          - generic [ref=f1e126]: P
          - generic [ref=f1e127]:
            - paragraph [ref=f1e128]: Platform Superadmin
            - paragraph [ref=f1e129]: admin
        - button "Sign out" [ref=f1e130]
    - generic [ref=f1e133]:
      - banner [ref=f1e134]:
        - generic [ref=f1e135]: P
      - main [ref=f1e137]:
        - generic [ref=f1e138]:
          - generic [ref=f1e139]:
            - generic [ref=f1e140]:
              - heading "Students" [level=1] [ref=f1e141]
              - paragraph [ref=f1e142]: 17 students shown
            - generic [ref=f1e143]:
              - button "⬇ Export CSV" [ref=f1e144]
              - button "⬆ Import CSV" [ref=f1e145]
              - link "+ Add Student" [ref=f1e146] [cursor=pointer]:
                - /url: /dashboard/admin/students/create
          - generic [ref=f1e147]:
            - generic [ref=f1e148]:
              - paragraph [ref=f1e149]: Total
              - paragraph [ref=f1e150]: "17"
            - generic [ref=f1e151] [cursor=pointer]:
              - paragraph [ref=f1e152]: Active
              - paragraph [ref=f1e153]: "16"
            - generic [ref=f1e154] [cursor=pointer]:
              - paragraph [ref=f1e155]: Suspended
              - paragraph [ref=f1e156]: "0"
            - generic [ref=f1e157] [cursor=pointer]:
              - paragraph [ref=f1e158]: Left
              - paragraph [ref=f1e159]: "0"
          - generic [ref=f1e161]:
            - textbox "Search name, code, email, school…" [ref=f1e162]
            - combobox [ref=f1e163]:
              - option "All Batches" [selected]
              - option "10th Foundation"
              - option "11th NEET"
              - option "8th Foundation"
              - option "9th Foundation"
              - option "ARCHIVE-2024"
              - option "Class 11 - Science"
              - option "Dropper Special"
              - option "Foundation XI"
              - option "JEE 2026 Batch A"
              - option "JEE-A (Pinnacle)"
              - option "JEE-B (Accelerate)"
              - option "NEET-1 (Ascent)"
            - combobox [ref=f1e164]:
              - option "All Statuses" [selected]
              - option "Active"
              - option "Suspended"
              - option "Left"
          - table [ref=f1e167]:
            - rowgroup [ref=f1e168]:
              - row [ref=f1e169]:
                - columnheader [ref=f1e170]:
                  - checkbox [ref=f1e171]
                - columnheader "#" [ref=f1e172]
                - columnheader "Student ↑" [ref=f1e173] [cursor=pointer]
                - columnheader "Code" [ref=f1e174]
                - columnheader "Class ⇅" [ref=f1e175] [cursor=pointer]
                - columnheader "Batch" [ref=f1e176]
                - columnheader "Admitted ⇅" [ref=f1e177] [cursor=pointer]
                - columnheader "Contact" [ref=f1e178]
                - columnheader "Status" [ref=f1e179]
                - columnheader "Login" [ref=f1e180]
                - columnheader "Actions" [ref=f1e181]
            - rowgroup [ref=f1e182]:
              - row [ref=f1e183]:
                - cell [ref=f1e184]:
                  - checkbox [ref=f1e185]
                - cell "1" [ref=f1e186]
                - cell "A Arjun Sharma demo001@bansal.internal" [ref=f1e187]:
                  - generic [ref=f1e188]:
                    - generic [ref=f1e189]: A
                    - generic [ref=f1e190]:
                      - paragraph [ref=f1e191]: Arjun Sharma
                      - paragraph [ref=f1e192]: demo001@bansal.internal
                - cell "DEMO001" [ref=f1e193]
                - cell "Cl. 12 / PCM" [ref=f1e194]:
                  - text: Cl. 12
                  - generic [ref=f1e195]: / PCM
                - cell "JEE 2026 Batch A" [ref=f1e196]
                - cell "21 Nov 25" [ref=f1e197]
                - cell [ref=f1e198]:
                  - generic [ref=f1e199]:
                    - link "📞 9876543210" [ref=f1e200] [cursor=pointer]:
                      - /url: tel:9876543210
                    - link "💬 9812345678" [ref=f1e201] [cursor=pointer]:
                      - /url: https://wa.me/919812345678
                - cell "ACTIVE" [ref=f1e202]:
                  - combobox [ref=f1e203] [cursor=pointer]:
                    - option "ACTIVE" [selected]
                    - option "SUSPENDED"
                    - option "LEFT"
                - cell "On" [ref=f1e204]
                - cell [ref=f1e208]:
                  - generic [ref=f1e209]:
                    - link "Edit" [ref=f1e210] [cursor=pointer]:
                      - /url: /dashboard/admin/students/ae378088-bdfc-4da9-b763-8c563daeaef9/edit
                    - link "Account" [ref=f1e211] [cursor=pointer]:
                      - /url: /dashboard/admin/student-accounts?search=demo001%40bansal.internal
                    - button "Delete" [ref=f1e212]
              - row [ref=f1e213]:
                - cell [ref=f1e214]:
                  - checkbox [ref=f1e215]
                - cell "2" [ref=f1e216]
                - cell "A Arjun Sharma St. Paul's Sr. Sec. School" [ref=f1e217]:
                  - generic [ref=f1e218]:
                    - generic [ref=f1e219]: A
                    - generic [ref=f1e220]:
                      - paragraph [ref=f1e221]: Arjun Sharma
                      - paragraph [ref=f1e222]: St. Paul's Sr. Sec. School
                - cell "BC2526001" [ref=f1e223]
                - cell "Cl. 11 / JEE" [ref=f1e224]:
                  - text: Cl. 11
                  - generic [ref=f1e225]: / JEE
                - cell "JEE-A (Pinnacle)" [ref=f1e226]
                - cell "1 Jul 25" [ref=f1e227]
                - cell [ref=f1e228]:
                  - link "📞 +91-9988776655" [ref=f1e230] [cursor=pointer]:
                    - /url: tel:+91-9988776655
                - cell "ACTIVE" [ref=f1e231]:
                  - combobox [ref=f1e232] [cursor=pointer]:
                    - option "ACTIVE" [selected]
                    - option "SUSPENDED"
                    - option "LEFT"
                - cell "On" [ref=f1e233]
                - cell [ref=f1e237]:
                  - generic [ref=f1e238]:
                    - link "Edit" [ref=f1e239] [cursor=pointer]:
                      - /url: /dashboard/admin/students/40000000-0000-0000-0000-000000000001/edit
                    - link "Account" [ref=f1e240] [cursor=pointer]:
                      - /url: /dashboard/admin/student-accounts?search=arjun.sharma%40student.bansalclasses.com
                    - button "Delete" [ref=f1e241]
              - row [ref=f1e242]:
                - cell [ref=f1e243]:
                  - checkbox [ref=f1e244]
                - cell "3" [ref=f1e245]
                - cell "A AutoTest Student 17667 stu-17667@bansal.internal" [ref=f1e246]:
                  - generic [ref=f1e247]:
                    - generic [ref=f1e248]: A
                    - generic [ref=f1e249]:
                      - paragraph [ref=f1e250]: AutoTest Student 17667
                      - paragraph [ref=f1e251]: stu-17667@bansal.internal
                - cell "STU-17667" [ref=f1e252]
                - cell "Cl. 6" [ref=f1e253]
                - cell "—" [ref=f1e254]
                - cell "22 Aug 26" [ref=f1e255]
                - cell "—" [ref=f1e256]
                - cell "ACTIVE" [ref=f1e259]:
                  - combobox [ref=f1e260] [cursor=pointer]:
                    - option "ACTIVE" [selected]
                    - option "SUSPENDED"
                    - option "LEFT"
                - cell "On" [ref=f1e261]
                - cell [ref=f1e265]:
                  - generic [ref=f1e266]:
                    - link "Edit" [ref=f1e267] [cursor=pointer]:
                      - /url: /dashboard/admin/students/5aa57e09-5134-467c-858c-633a1970fdf9/edit
                    - link "Account" [ref=f1e268] [cursor=pointer]:
                      - /url: /dashboard/admin/student-accounts?search=stu-17667%40bansal.internal
                    - button "Delete" [ref=f1e269]
              - row [ref=f1e270]:
                - cell [ref=f1e271]:
                  - checkbox [ref=f1e272]
                - cell "4" [ref=f1e273]
                - cell "A AutoTest Student 27365 stu-27365@bansal.internal" [ref=f1e274]:
                  - generic [ref=f1e275]:
                    - generic [ref=f1e276]: A
                    - generic [ref=f1e277]:
                      - paragraph [ref=f1e278]: AutoTest Student 27365
                      - paragraph [ref=f1e279]: stu-27365@bansal.internal
                - cell "STU-27365" [ref=f1e280]
                - cell "Cl. 6" [ref=f1e281]
                - cell "—" [ref=f1e282]
                - cell "22 Aug 26" [ref=f1e283]
                - cell "—" [ref=f1e284]
                - cell "ACTIVE" [ref=f1e287]:
                  - combobox [ref=f1e288] [cursor=pointer]:
                    - option "ACTIVE" [selected]
                    - option "SUSPENDED"
                    - option "LEFT"
                - cell "On" [ref=f1e289]
                - cell [ref=f1e293]:
                  - generic [ref=f1e294]:
                    - link "Edit" [ref=f1e295] [cursor=pointer]:
                      - /url: /dashboard/admin/students/dd6a24f9-5cd6-489b-88a3-49c0706cbfb6/edit
                    - link "Account" [ref=f1e296] [cursor=pointer]:
                      - /url: /dashboard/admin/student-accounts?search=stu-27365%40bansal.internal
                    - button "Delete" [ref=f1e297]
              - row [ref=f1e298]:
                - cell [ref=f1e299]:
                  - checkbox [ref=f1e300]
                - cell "5" [ref=f1e301]
                - cell "A AutoTest Student 36985 stu-36985@bansal.internal" [ref=f1e302]:
                  - generic [ref=f1e303]:
                    - generic [ref=f1e304]: A
                    - generic [ref=f1e305]:
                      - paragraph [ref=f1e306]: AutoTest Student 36985
                      - paragraph [ref=f1e307]: stu-36985@bansal.internal
                - cell "STU-36985" [ref=f1e308]
                - cell "Cl. 6" [ref=f1e309]
                - cell "—" [ref=f1e310]
                - cell "22 Aug 26" [ref=f1e311]
                - cell "—" [ref=f1e312]
                - cell "ACTIVE" [ref=f1e315]:
                  - combobox [ref=f1e316] [cursor=pointer]:
                    - option "ACTIVE" [selected]
                    - option "SUSPENDED"
                    - option "LEFT"
                - cell "On" [ref=f1e317]
                - cell [ref=f1e321]:
                  - generic [ref=f1e322]:
                    - link "Edit" [ref=f1e323] [cursor=pointer]:
                      - /url: /dashboard/admin/students/4c0d130b-2a30-4a2e-b408-d5e908f66020/edit
                    - link "Account" [ref=f1e324] [cursor=pointer]:
                      - /url: /dashboard/admin/student-accounts?search=stu-36985%40bansal.internal
                    - button "Delete" [ref=f1e325]
              - row [ref=f1e326]:
                - cell [ref=f1e327]:
                  - checkbox [ref=f1e328]
                - cell "6" [ref=f1e329]
                - cell "A AutoTest Student 60614 stu-60614@bansal.internal" [ref=f1e330]:
                  - generic [ref=f1e331]:
                    - generic [ref=f1e332]: A
                    - generic [ref=f1e333]:
                      - paragraph [ref=f1e334]: AutoTest Student 60614
                      - paragraph [ref=f1e335]: stu-60614@bansal.internal
                - cell "STU-60614" [ref=f1e336]
                - cell "Cl. 6" [ref=f1e337]
                - cell "—" [ref=f1e338]
                - cell "22 Aug 26" [ref=f1e339]
                - cell "—" [ref=f1e340]
                - cell "ACTIVE" [ref=f1e343]:
                  - combobox [ref=f1e344] [cursor=pointer]:
                    - option "ACTIVE" [selected]
                    - option "SUSPENDED"
                    - option "LEFT"
                - cell "On" [ref=f1e345]
                - cell [ref=f1e349]:
                  - generic [ref=f1e350]:
                    - link "Edit" [ref=f1e351] [cursor=pointer]:
                      - /url: /dashboard/admin/students/d12d255e-c429-4b7e-bbf8-9392fa0f3b69/edit
                    - link "Account" [ref=f1e352] [cursor=pointer]:
                      - /url: /dashboard/admin/student-accounts?search=stu-60614%40bansal.internal
                    - button "Delete" [ref=f1e353]
              - row [ref=f1e354]:
                - cell [ref=f1e355]:
                  - checkbox [ref=f1e356]
                - cell "7" [ref=f1e357]
                - cell "D Diwanshu Panwar DSP" [ref=f1e358]:
                  - generic [ref=f1e359]:
                    - generic [ref=f1e360]: D
                    - generic [ref=f1e361]:
                      - paragraph [ref=f1e362]: Diwanshu Panwar
                      - paragraph [ref=f1e363]: DSP
                - cell "B11F001" [ref=f1e364]
                - cell "Cl. 11 / NEET" [ref=f1e365]:
                  - text: Cl. 11
                  - generic [ref=f1e366]: / NEET
                - cell "11th NEET" [ref=f1e367]
                - cell "23 Apr 26" [ref=f1e368]
                - cell "—" [ref=f1e369]
                - cell "ACTIVE" [ref=f1e372]:
                  - combobox [ref=f1e373] [cursor=pointer]:
                    - option "ACTIVE" [selected]
                    - option "SUSPENDED"
                    - option "LEFT"
                - cell "On" [ref=f1e374]
                - cell [ref=f1e378]:
                  - generic [ref=f1e379]:
                    - link "Edit" [ref=f1e380] [cursor=pointer]:
                      - /url: /dashboard/admin/students/1c986e0e-cb9d-4aa5-af5d-895de01b3335/edit
                    - link "Account" [ref=f1e381] [cursor=pointer]:
                      - /url: /dashboard/admin/student-accounts?search=b11f001%40bansal.internal
                    - button "Delete" [ref=f1e382]
              - row [ref=f1e383]:
                - cell [ref=f1e384]:
                  - checkbox [ref=f1e385]
                - cell "8" [ref=f1e386]
                - cell "F First Second Lexicon" [ref=f1e387]:
                  - generic [ref=f1e388]:
                    - generic [ref=f1e389]: F
                    - generic [ref=f1e390]:
                      - paragraph [ref=f1e391]: First Second
                      - paragraph [ref=f1e392]: Lexicon
                - cell "B11F004" [ref=f1e393]
                - cell "Cl. 11 / PCB" [ref=f1e394]:
                  - text: Cl. 11
                  - generic [ref=f1e395]: / PCB
                - cell "11th NEET" [ref=f1e396]
                - cell "7 May 26" [ref=f1e397]
                - cell [ref=f1e398]:
                  - link "📞 9888776654" [ref=f1e400] [cursor=pointer]:
                    - /url: tel:9888776654
                - cell "ACTIVE" [ref=f1e401]:
                  - combobox [ref=f1e402] [cursor=pointer]:
                    - option "ACTIVE" [selected]
                    - option "SUSPENDED"
                    - option "LEFT"
                - cell "On" [ref=f1e403]
                - cell [ref=f1e407]:
                  - generic [ref=f1e408]:
                    - link "Edit" [ref=f1e409] [cursor=pointer]:
                      - /url: /dashboard/admin/students/2d88e827-5932-48af-9bcd-f4c0a4d388a9/edit
                    - link "Account" [ref=f1e410] [cursor=pointer]:
                      - /url: /dashboard/admin/student-accounts?search=b11f004%40bansal.internal
                    - button "Delete" [ref=f1e411]
              - row [ref=f1e412]:
                - cell [ref=f1e413]:
                  - checkbox [ref=f1e414]
                - cell "9" [ref=f1e415]
                - cell "K Kavya Nair Narayana School" [ref=f1e416]:
                  - generic [ref=f1e417]:
                    - generic [ref=f1e418]: K
                    - generic [ref=f1e419]:
                      - paragraph [ref=f1e420]: Kavya Nair
                      - paragraph [ref=f1e421]: Narayana School
                - cell "BC2526006" [ref=f1e422]
                - cell "Cl. 11 / NEET" [ref=f1e423]:
                  - text: Cl. 11
                  - generic [ref=f1e424]: / NEET
                - cell "NEET-1 (Ascent)" [ref=f1e425]
                - cell "1 Jul 25" [ref=f1e426]
                - cell [ref=f1e427]:
                  - link "📞 +91-9988776660" [ref=f1e429] [cursor=pointer]:
                    - /url: tel:+91-9988776660
                - cell "ACTIVE" [ref=f1e430]:
                  - combobox [ref=f1e431] [cursor=pointer]:
                    - option "ACTIVE" [selected]
                    - option "SUSPENDED"
                    - option "LEFT"
                - cell "Off" [ref=f1e432]
                - cell [ref=f1e436]:
                  - generic [ref=f1e437]:
                    - link "Edit" [ref=f1e438] [cursor=pointer]:
                      - /url: /dashboard/admin/students/40000000-0000-0000-0000-000000000006/edit
                    - link "Account" [ref=f1e439] [cursor=pointer]:
                      - /url: /dashboard/admin/student-accounts?search=kavya.nair%40student.bansalclasses.com
                    - button "Delete" [ref=f1e440]
              - row [ref=f1e441]:
                - cell [ref=f1e442]:
                  - checkbox [ref=f1e443]
                - cell "10" [ref=f1e444]
                - cell "K Ketu Lexicon" [ref=f1e445]:
                  - generic [ref=f1e446]:
                    - generic [ref=f1e447]: K
                    - generic [ref=f1e448]:
                      - paragraph [ref=f1e449]: Ketu
                      - paragraph [ref=f1e450]: Lexicon
                - cell "B08F002" [ref=f1e451]
                - cell "Cl. 8 / Foundation" [ref=f1e452]:
                  - text: Cl. 8
                  - generic [ref=f1e453]: / Foundation
                - cell "8th Foundation" [ref=f1e454]
                - cell "28 Apr 26" [ref=f1e455]
                - cell "—" [ref=f1e456]
                - cell "ACTIVE" [ref=f1e459]:
                  - combobox [ref=f1e460] [cursor=pointer]:
                    - option "ACTIVE" [selected]
                    - option "SUSPENDED"
                    - option "LEFT"
                - cell "On" [ref=f1e461]
                - cell [ref=f1e465]:
                  - generic [ref=f1e466]:
                    - link "Edit" [ref=f1e467] [cursor=pointer]:
                      - /url: /dashboard/admin/students/5d4987bf-3f91-48d0-9bf5-187b2da15990/edit
                    - link "Account" [ref=f1e468] [cursor=pointer]:
                      - /url: /dashboard/admin/student-accounts?search=b08f002%40bansal.internal
                    - button "Delete" [ref=f1e469]
              - row [ref=f1e470]:
                - cell [ref=f1e471]:
                  - checkbox [ref=f1e472]
                - cell "11" [ref=f1e473]
                - cell "P Parth Choudhary Lexicon" [ref=f1e474]:
                  - generic [ref=f1e475]:
                    - generic [ref=f1e476]: P
                    - generic [ref=f1e477]:
                      - paragraph [ref=f1e478]: Parth Choudhary
                      - paragraph [ref=f1e479]: Lexicon
                - cell "B10F001" [ref=f1e480]
                - cell "Cl. 10 / FOUNDATION" [ref=f1e481]:
                  - text: Cl. 10
                  - generic [ref=f1e482]: / FOUNDATION
                - cell "10th Foundation" [ref=f1e483]
                - cell "23 Apr 26" [ref=f1e484]
                - cell "—" [ref=f1e485]
                - cell "ACTIVE" [ref=f1e488]:
                  - combobox [ref=f1e489] [cursor=pointer]:
                    - option "ACTIVE" [selected]
                    - option "SUSPENDED"
                    - option "LEFT"
                - cell "On" [ref=f1e490]
                - cell [ref=f1e494]:
                  - generic [ref=f1e495]:
                    - link "Edit" [ref=f1e496] [cursor=pointer]:
                      - /url: /dashboard/admin/students/094fe7ed-a2c9-4903-85ce-0d1bc7dd747a/edit
                    - link "Account" [ref=f1e497] [cursor=pointer]:
                      - /url: /dashboard/admin/student-accounts?search=b10f001%40bansal.internal
                    - button "Delete" [ref=f1e498]
              - row [ref=f1e499]:
                - cell [ref=f1e500]:
                  - checkbox [ref=f1e501]
                - cell "12" [ref=f1e502]
                - cell "P Priya Verma DAV Public School" [ref=f1e503]:
                  - generic [ref=f1e504]:
                    - generic [ref=f1e505]: P
                    - generic [ref=f1e506]:
                      - paragraph [ref=f1e507]: Priya Verma
                      - paragraph [ref=f1e508]: DAV Public School
                - cell "BC2526002" [ref=f1e509]
                - cell "Cl. 11 / JEE" [ref=f1e510]:
                  - text: Cl. 11
                  - generic [ref=f1e511]: / JEE
                - cell "JEE-A (Pinnacle)" [ref=f1e512]
                - cell "1 Jul 25" [ref=f1e513]
                - cell [ref=f1e514]:
                  - link "📞 +91-9988776656" [ref=f1e516] [cursor=pointer]:
                    - /url: tel:+91-9988776656
                - cell "ACTIVE" [ref=f1e517]:
                  - combobox [ref=f1e518] [cursor=pointer]:
                    - option "ACTIVE" [selected]
                    - option "SUSPENDED"
                    - option "LEFT"
                - cell "On" [ref=f1e519]
                - cell [ref=f1e523]:
                  - generic [ref=f1e524]:
                    - link "Edit" [ref=f1e525] [cursor=pointer]:
                      - /url: /dashboard/admin/students/40000000-0000-0000-0000-000000000002/edit
                    - link "Account" [ref=f1e526] [cursor=pointer]:
                      - /url: /dashboard/admin/student-accounts?search=priya.verma%40student.bansalclasses.com
                    - button "Delete" [ref=f1e527]
              - row [ref=f1e528]:
                - cell [ref=f1e529]:
                  - checkbox [ref=f1e530]
                - cell "13" [ref=f1e531]
                - cell "R Rahu DPS" [ref=f1e532]:
                  - generic [ref=f1e533]:
                    - generic [ref=f1e534]: R
                    - generic [ref=f1e535]:
                      - paragraph [ref=f1e536]: Rahu
                      - paragraph [ref=f1e537]: DPS
                - cell "B11F003" [ref=f1e538]
                - cell "Cl. 11 / NEET" [ref=f1e539]:
                  - text: Cl. 11
                  - generic [ref=f1e540]: / NEET
                - cell "11th NEET" [ref=f1e541]
                - cell "28 Apr 26" [ref=f1e542]
                - cell "—" [ref=f1e543]
                - cell "ACTIVE" [ref=f1e546]:
                  - combobox [ref=f1e547] [cursor=pointer]:
                    - option "ACTIVE" [selected]
                    - option "SUSPENDED"
                    - option "LEFT"
                - cell "On" [ref=f1e548]
                - cell [ref=f1e552]:
                  - generic [ref=f1e553]:
                    - link "Edit" [ref=f1e554] [cursor=pointer]:
                      - /url: /dashboard/admin/students/39060c0d-8fc0-4c3b-8421-57b540f4e624/edit
                    - link "Account" [ref=f1e555] [cursor=pointer]:
                      - /url: /dashboard/admin/student-accounts?search=b11f003%40bansal.internal
                    - button "Delete" [ref=f1e556]
              - row [ref=f1e557]:
                - cell [ref=f1e558]:
                  - checkbox [ref=f1e559]
                - cell "14" [ref=f1e560]
                - cell "R Rohit Gupta Kendriya Vidyalaya" [ref=f1e561]:
                  - generic [ref=f1e562]:
                    - generic [ref=f1e563]: R
                    - generic [ref=f1e564]:
                      - paragraph [ref=f1e565]: Rohit Gupta
                      - paragraph [ref=f1e566]: Kendriya Vidyalaya
                - cell "BC2526003" [ref=f1e567]
                - cell "Cl. 12 / JEE" [ref=f1e568]:
                  - text: Cl. 12
                  - generic [ref=f1e569]: / JEE
                - cell "JEE-B (Accelerate)" [ref=f1e570]
                - cell "1 Jul 25" [ref=f1e571]
                - cell [ref=f1e572]:
                  - link "📞 +91-9988776657" [ref=f1e574] [cursor=pointer]:
                    - /url: tel:+91-9988776657
                - cell "ACTIVE" [ref=f1e575]:
                  - combobox [ref=f1e576] [cursor=pointer]:
                    - option "ACTIVE" [selected]
                    - option "SUSPENDED"
                    - option "LEFT"
                - cell "On" [ref=f1e577]
                - cell [ref=f1e581]:
                  - generic [ref=f1e582]:
                    - link "Edit" [ref=f1e583] [cursor=pointer]:
                      - /url: /dashboard/admin/students/40000000-0000-0000-0000-000000000003/edit
                    - link "Account" [ref=f1e584] [cursor=pointer]:
                      - /url: /dashboard/admin/student-accounts?search=rohit.gupta%40student.bansalclasses.com
                    - button "Delete" [ref=f1e585]
              - row [ref=f1e586]:
                - cell [ref=f1e587]:
                  - checkbox [ref=f1e588]
                - cell "15" [ref=f1e589]
                - cell "S Sahil Saini DPS" [ref=f1e590]:
                  - generic [ref=f1e591]:
                    - generic [ref=f1e592]: S
                    - generic [ref=f1e593]:
                      - paragraph [ref=f1e594]: Sahil Saini
                      - paragraph [ref=f1e595]: DPS
                - cell "B08003" [ref=f1e596]
                - cell "Cl. 8 / FOUNDATION" [ref=f1e597]:
                  - text: Cl. 8
                  - generic [ref=f1e598]: / FOUNDATION
                - cell "8th Foundation" [ref=f1e599]
                - cell "23 Apr 26" [ref=f1e600]
                - cell "—" [ref=f1e601]
                - cell "ACTIVE" [ref=f1e604]:
                  - combobox [ref=f1e605] [cursor=pointer]:
                    - option "ACTIVE" [selected]
                    - option "SUSPENDED"
                    - option "LEFT"
                - cell "On" [ref=f1e606]
                - cell [ref=f1e610]:
                  - generic [ref=f1e611]:
                    - link "Edit" [ref=f1e612] [cursor=pointer]:
                      - /url: /dashboard/admin/students/e8f8ced2-be0a-4d64-817c-705a57cce511/edit
                    - link "Account" [ref=f1e613] [cursor=pointer]:
                      - /url: /dashboard/admin/student-accounts?search=b08003%40bansal.internal
                    - button "Delete" [ref=f1e614]
              - row [ref=f1e615]:
                - cell [ref=f1e616]:
                  - checkbox [ref=f1e617]
                - cell "16" [ref=f1e618]
                - cell "S Second DPS" [ref=f1e619]:
                  - generic [ref=f1e620]:
                    - generic [ref=f1e621]: S
                    - generic [ref=f1e622]:
                      - paragraph [ref=f1e623]: Second
                      - paragraph [ref=f1e624]: DPS
                - cell "STUDENT002" [ref=f1e625]
                - cell "Cl. 11 / NEET" [ref=f1e626]:
                  - text: Cl. 11
                  - generic [ref=f1e627]: / NEET
                - cell "11th NEET" [ref=f1e628]
                - cell "7 May 26" [ref=f1e629]
                - cell [ref=f1e630]:
                  - link "📞 9876545678" [ref=f1e632] [cursor=pointer]:
                    - /url: tel:9876545678
                - cell "ACTIVE" [ref=f1e633]:
                  - combobox [ref=f1e634] [cursor=pointer]:
                    - option "ACTIVE" [selected]
                    - option "SUSPENDED"
                    - option "LEFT"
                - cell "On" [ref=f1e635]
                - cell [ref=f1e639]:
                  - generic [ref=f1e640]:
                    - link "Edit" [ref=f1e641] [cursor=pointer]:
                      - /url: /dashboard/admin/students/8396126a-8ffb-4124-b181-9459344fbfdb/edit
                    - link "Account" [ref=f1e642] [cursor=pointer]:
                      - /url: /dashboard/admin/student-accounts?search=student002%40bansal.internal
                    - button "Delete" [ref=f1e643]
              - row [ref=f1e644]:
                - cell [ref=f1e645]:
                  - checkbox [ref=f1e646]
                - cell "17" [ref=f1e647]
                - cell "T Test Student Delhi Public School" [ref=f1e648]:
                  - generic [ref=f1e649]:
                    - generic [ref=f1e650]: T
                    - generic [ref=f1e651]:
                      - paragraph [ref=f1e652]: Test Student
                      - paragraph [ref=f1e653]: Delhi Public School
                - cell "STUDENT001" [ref=f1e654]
                - cell "Cl. 11 / NEET" [ref=f1e655]:
                  - text: Cl. 11
                  - generic [ref=f1e656]: / NEET
                - cell "11th NEET" [ref=f1e657]
                - cell "8 May 26" [ref=f1e658]
                - cell "—" [ref=f1e659]
                - cell "ACTIVE" [ref=f1e662]:
                  - combobox [ref=f1e663] [cursor=pointer]:
                    - option "ACTIVE" [selected]
                    - option "SUSPENDED"
                    - option "LEFT"
                - cell "On" [ref=f1e664]
                - cell [ref=f1e668]:
                  - generic [ref=f1e669]:
                    - link "Edit" [ref=f1e670] [cursor=pointer]:
                      - /url: /dashboard/admin/students/b518620b-7c17-4ac1-b9cf-c64ba15bd49b/edit
                    - link "Account" [ref=f1e671] [cursor=pointer]:
                      - /url: /dashboard/admin/student-accounts?search=student001%40bansal.internal
                    - button "Delete" [ref=f1e672]
```

# Test source

```ts
  1  | import { test, expect } from '../fixtures/auth-fixtures';
  2  | 
  3  | test.describe('Integration: Student Lifecycle', () => {
  4  |   test('Admin can create a new student and verify them in the roster', async ({ adminPage }) => {
  5  |     
  6  |     const uniqueId = Date.now().toString().slice(-5);
  7  |     const studentName = `AutoTest Student ${uniqueId}`;
  8  |     const studentCode = `STU-${uniqueId}`;
  9  |     const studentEmail = `autotest+${uniqueId}@bansalclasses.com`;
  10 |     const studentPass = `SecureTest123!`;
  11 | 
  12 |     await adminPage.goto('/dashboard/admin/students/create');
  13 |     await adminPage.waitForLoadState('networkidle');
  14 | 
  15 |     // ==========================================
  16 |     // STEP 1: Personal & Academic
  17 |     // ==========================================
  18 |     await adminPage.getByPlaceholder(/Rahul Sharma/i).fill(studentName);
  19 |     await adminPage.getByPlaceholder(/BS2024001/i).fill(studentCode);
  20 | 
  21 |     const nativeClassSelect = adminPage.locator('select', { hasText: 'Select class' });
  22 |     const customClassBtn = adminPage.locator('button', { hasText: 'Select class' });
  23 | 
  24 |     if (await nativeClassSelect.isVisible()) {
  25 |         await nativeClassSelect.selectOption({ index: 1 });
  26 |     } else if (await customClassBtn.isVisible()) {
  27 |         await customClassBtn.click();
  28 |         await adminPage.waitForTimeout(500); 
  29 |         await adminPage.locator('[role="option"]').nth(1).click();
  30 |     }
  31 | 
  32 |     const nextBtn = adminPage.getByRole('button', { name: /next|continue/i }).first();
  33 |     if (await nextBtn.isVisible()) {
  34 |         await nextBtn.click();
  35 |     } else {
  36 |         await adminPage.getByText('Login & Access').click();
  37 |     }
  38 | 
  39 |     // ==========================================
  40 |     // STEP 2: Login & Access
  41 |     // ==========================================
  42 |     await expect(adminPage.getByText(/Class is required/i)).toBeHidden();
  43 |     await adminPage.waitForTimeout(500); 
  44 |     
  45 |     const createLoginCheckbox = adminPage.getByLabel(/Create login account now/i);
  46 |     if (await createLoginCheckbox.isVisible().catch(() => false)) {
  47 |         const isChecked = await createLoginCheckbox.isChecked();
  48 |         if (!isChecked) await createLoginCheckbox.check();
  49 |     }
  50 | 
  51 |     await adminPage.getByPlaceholder(/student@example.com/i).fill(studentEmail);
  52 |     await adminPage.getByPlaceholder(/Min 6 characters/i).fill(studentPass);
  53 | 
  54 |     // Submit the form
> 55 |     await adminPage.getByRole('button', { name: /Create Student/i }).click();
     |                                                                      ^ Error: locator.click: Target page, context or browser has been closed
  56 | 
  57 |     // ==========================================
  58 |     // STEP 3: Verification & Smart Error Catching
  59 |     // ==========================================
  60 |     
  61 |     // Create a listener for any red error alerts on the UI
  62 |     const errorAlert = adminPage.locator('.text-red-500, .bg-red-50, [role="alert"]').filter({ hasText: /violates|error|null|invalid/i }).first();
  63 |     
  64 |     try {
  65 |         // Race condition: Wait for either a successful redirect OR a red error box to appear
  66 |         await Promise.race([
  67 |             adminPage.waitForURL(/\/dashboard\/admin\/students(?!\/create)/, { timeout: 15000 }),
  68 |             errorAlert.waitFor({ state: 'visible', timeout: 15000 }).then(async () => {
  69 |                 const errText = await errorAlert.innerText();
  70 |                 throw new Error(`BACKEND REJECTED PAYLOAD: ${errText}`);
  71 |             })
  72 |         ]);
  73 |     } catch (e: any) {
  74 |         // If the error was our custom backend rejection, crash the test and print it
  75 |         if (e.message.includes('BACKEND REJECTED')) throw e;
  76 |         
  77 |         // Otherwise, gracefully navigate to the list
  78 |         await adminPage.goto('/dashboard/admin/students');
  79 |     }
  80 | 
  81 |     await adminPage.waitForLoadState('networkidle');
  82 |     await expect(adminPage.getByText(studentName).first()).toBeVisible({ timeout: 10000 });
  83 |   });
  84 | });
```