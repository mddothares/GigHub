// Mock data for the design mockup only. Names and businesses are fictional.
export const businesses = {
  b1: { id: "b1", name: "Kacha Morich Cafe", kind: "individual", area: "Bashundhara R/A", verified: true },
  b2: { id: "b2", name: "Pixelbari Studio", kind: "company", area: "Dhanmondi", verified: true },
  b3: { id: "b3", name: "Shapla Events Ltd", kind: "company", area: "Bashundhara R/A", verified: true },
  b4: { id: "b4", name: "Notun Path Tutoring", kind: "individual", area: "Banani", verified: true },
  b5: { id: "b5", name: "Nodi Software Ltd", kind: "company", area: "Gulshan 1", verified: true },
  b6: { id: "b6", name: "Uttara Fitness Club", kind: "individual", area: "Uttara", verified: false },
  b7: { id: "b7", name: "Mirpur Pharma Distributors", kind: "company", area: "Mirpur 10", verified: true },
  b8: { id: "b8", name: "Golpo Press", kind: "individual", area: "Online", verified: true },
};

export const jobs = [
  {
    id: "j1", biz: "b1", title: "Weekend barista assistant", type: "part_time", category: "Food and beverage",
    pay: 130, structure: "hourly", method: "cash", locType: "business_premises", arrangement: "on_site",
    location: "House 14, Road 7, Block C, Bashundhara R/A", area: "Bashundhara",
    schedule: "Fri and Sat, 4 pm to 10 pm", start: "2026-12-12", end: "2027-02-28", deadline: "2026-12-14",
    vacancies: 2, filled: 1, skills: ["Customer service", "Bangla and English", "Cash handling"], experience: "None needed. We train you on the first shift.",
    safety: "Shift ends at 10 pm. We pay for a rickshaw to the IUB gate for anyone on the late shift.",
    description: "Help our baristas during the weekend rush. You will take orders, prepare simple drinks after training, keep the counter clean and handle cash payments. Good for students who want regular hours close to campus.",
    posted: "2 days ago",
  },
  {
    id: "j2", biz: "b2", title: "Social media content creator", type: "freelance", category: "Design and media",
    pay: 4500, structure: "fixed", method: "bkash", locType: "online", arrangement: "remote",
    location: "Online. Weekly check-in on Google Meet.", area: "Online",
    schedule: "12 posts over 3 weeks, flexible hours", start: "2026-12-15", end: "2027-01-05", deadline: "2026-12-11",
    vacancies: 1, filled: 0, skills: ["Canva or Figma", "Copywriting", "Instagram"], experience: "Share 3 posts you have made before.",
    safety: "",
    description: "Create 12 Instagram posts and captions for a Dhanmondi bakery client. We give you the brief, brand colours and product photos. Payment is sent by bKash after the final post is approved.",
    posted: "Yesterday",
  },
  {
    id: "j3", biz: "b3", title: "Event registration desk", type: "one_time_gig", category: "Events",
    pay: 1500, structure: "daily", method: "cash", locType: "other_place", arrangement: "on_site",
    location: "International Convention City Bashundhara, Hall 2", area: "Bashundhara",
    schedule: "Sat 20 Dec, 8 am to 6 pm", start: "2026-12-20", end: "2026-12-20", deadline: "2026-12-16",
    vacancies: 6, filled: 2, skills: ["Friendly with guests", "Basic laptop use"], experience: "",
    safety: "Lunch is provided. The venue has its own security staff and a first-aid room.",
    description: "Check in guests at a two-day tech expo, print badges and answer simple questions. A Shapla supervisor is at the desk all day.",
    posted: "3 days ago",
  },
  {
    id: "j4", biz: "b4", title: "Home tutor, Class 8 maths", type: "part_time", category: "Tutoring",
    pay: 8000, structure: "monthly", method: "bank_transfer", locType: "private_home", arrangement: "on_site",
    location: "Road 11, Banani. The exact flat number is shared after selection.", area: "Banani",
    schedule: "Sun, Tue and Thu, 5 pm to 7 pm", start: "2027-01-04", end: "2027-06-30", deadline: "2026-12-22",
    vacancies: 1, filled: 0, skills: ["Maths", "English medium curriculum"], experience: "At least one term of tutoring.",
    safety: "A parent is at home during every session. The first session is a trial with the parent present.",
    description: "Tutor one Class 8 student in maths for the second term. The family wants weekly progress notes and help preparing for school tests.",
    posted: "Today",
  },
  {
    id: "j5", biz: "b5", title: "Website QA intern", type: "internship", category: "Technology",
    pay: 10000, structure: "monthly", method: "bank_transfer", locType: "business_premises", arrangement: "hybrid",
    location: "Level 6, 52 Gulshan Avenue, Gulshan 1", area: "Gulshan",
    schedule: "20 hours a week, two days in office", start: "2027-01-10", end: "2027-04-10", deadline: "2026-12-28",
    vacancies: 2, filled: 0, skills: ["Manual testing", "Chrome DevTools", "Clear writing"], experience: "CSE or related students preferred.",
    safety: "Office hours only. Building has card access and a lift.",
    description: "Test client websites before release, write clear bug reports and re-check fixes with our developers. You get a mentor and a certificate at the end.",
    posted: "4 days ago",
  },
  {
    id: "j6", biz: "b6", title: "Leaflet distribution, Uttara", type: "one_time_gig", category: "Marketing",
    pay: 900, structure: "fixed", method: "bkash", locType: "other_place", arrangement: "on_site",
    location: "Sector 7 and Sector 11 market areas, Uttara", area: "Uttara",
    schedule: "Fri 12 Dec, 3 pm to 7 pm", start: "2026-12-12", end: "2026-12-12", deadline: "2026-12-10",
    vacancies: 4, filled: 1, skills: [], experience: "",
    safety: "You work in pairs. Daylight hours only. A club staff member stays at the Sector 7 gate.",
    description: "Hand out leaflets for the new year membership offer near two busy market areas.",
    posted: "5 days ago",
  },
  {
    id: "j7", biz: "b7", title: "Data entry assistant", type: "temporary", category: "Office and admin",
    pay: 600, structure: "daily", method: "nagad", locType: "business_premises", arrangement: "on_site",
    location: "Plot 9, Section 10, Mirpur", area: "Mirpur",
    schedule: "Sun to Thu, 10 am to 3 pm, for two weeks", start: "2026-12-14", end: "2026-12-25", deadline: "2026-12-12",
    vacancies: 1, filled: 0, skills: ["Excel", "Typing"], experience: "",
    safety: "",
    description: "Enter delivery records from paper invoices into Excel and check totals.",
    posted: "1 week ago",
  },
  {
    id: "j8", biz: "b8", title: "Bangla to English translator", type: "freelance", category: "Writing",
    pay: 3000, structure: "fixed", method: "bkash", locType: "online", arrangement: "remote",
    location: "Online, files shared by email", area: "Online",
    schedule: "About 5,000 words, due in 10 days", start: "2026-12-10", end: "2026-12-20", deadline: "2026-12-13",
    vacancies: 1, filled: 0, skills: ["Bangla", "English writing"], experience: "Send one translated paragraph with your application.",
    safety: "",
    description: "Translate three short stories for a bilingual anthology. An editor reviews the first story before you continue.",
    posted: "2 days ago",
  },
];

export const labels = {
  type: { part_time: "Part-time", full_time: "Full-time", temporary: "Temporary", internship: "Internship", freelance: "Freelance", contract: "Contract", one_time_gig: "One-time gig", seasonal: "Seasonal" },
  structure: { hourly: "/ hour", daily: "/ day", weekly: "/ week", monthly: "/ month", fixed: "fixed" },
  method: { cash: "Cash", bkash: "bKash", nagad: "Nagad", bank_transfer: "Bank transfer", other: "Other agreed method" },
  locType: { business_premises: "At the business", other_place: "Other agreed place", online: "Online", private_home: "Private home" },
  locIcon: { business_premises: "ph-storefront", other_place: "ph-map-pin", online: "ph-globe-simple", private_home: "ph-house-line" },
  arrangement: { on_site: "On-site", remote: "Remote", hybrid: "Hybrid" },
};

export const categories = ["Food and beverage", "Tutoring", "Events", "Technology", "Design and media", "Marketing", "Office and admin", "Writing", "Retail"];

export const applicants = [
  { id: "a1", name: "Farhan Kabir", initials: "FK", uni: "IUB, BBA (Marketing)", skills: ["Customer service", "Cash handling"], message: "I worked weekend shifts at a juice bar in Uttara last summer. I can do both Friday and Saturday.", when: "3 days ago", status: "selected", phone: "01712 448 903", seat: 1 },
  { id: "a2", name: "Arif Hossain", initials: "AH", uni: "IUB, CSE", skills: ["Bangla and English", "Coffee"], message: "I live in Block D, five minutes away. I make coffee at home every day and would like to learn properly.", when: "2 days ago", status: "applied" },
  { id: "a3", name: "Nusrat Jahan", initials: "NJ", uni: "IUB, Economics", skills: ["Customer service"], message: "Available every weekend until February. I have no cafe experience but I learn fast.", when: "Yesterday", status: "applied" },
  { id: "a4", name: "Maliha Chowdhury", initials: "MC", uni: "IUB, English", skills: ["Bangla and English"], message: "Only free on Saturdays, sorry if that does not work.", when: "Yesterday", status: "not_selected" },
];

export const myJobs = [
  { id: "j1", title: "Weekend barista assistant", state: "open", verification: "verified", applicants: 4, vacancies: 2, filled: 1 },
  { id: "jx1", title: "Kitchen helper, winter menu", state: "open", verification: "pending", applicants: 0, vacancies: 1, filled: 0 },
  { id: "jx2", title: "Cashier, December rush", state: "closed_deadline", verification: "verified", applicants: 7, vacancies: 1, filled: 1 },
];

export const notifications = {
  student: [
    { ic: "ph-check-circle", text: "You were selected for <b>Event registration desk</b> at Shapla Events Ltd.", when: "2 hours ago", unread: true, href: "student.html" },
    { ic: "ph-money", text: "Uttara Fitness Club marked <b>Leaflet distribution</b> as paid.", when: "Yesterday", unread: true, href: "student.html" },
    { ic: "ph-x-circle", text: "Nodi Software Ltd filled <b>Website QA intern</b> with other applicants.", when: "3 days ago", unread: false, href: "student.html" },
  ],
  business: [
    { ic: "ph-calendar-x", text: "<b>Cashier, December rush</b> closed because its deadline passed. Extend the deadline to reopen it.", when: "This morning", unread: true, href: "business.html" },
    { ic: "ph-user-plus", text: "Nusrat Jahan applied to <b>Weekend barista assistant</b>.", when: "Yesterday", unread: true, href: "business.html" },
    { ic: "ph-hourglass", text: "<b>Kitchen helper, winter menu</b> is waiting for verification.", when: "Yesterday", unread: false, href: "business.html" },
  ],
  admin: [
    { ic: "ph-flag", text: "New report on <b>Home tutor, Class 8 maths</b>.", when: "1 hour ago", unread: true, href: "admin.html" },
    { ic: "ph-briefcase", text: "3 jobs are waiting for verification.", when: "Today", unread: true, href: "admin.html" },
  ],
};

export const roles = {
  student: { name: "Tasnim Rahman", initials: "TR" },
  business: { name: "Kacha Morich Cafe", initials: "KM" },
  admin: { name: "Admin", initials: "AD" },
};
