# Generates the static HTML shells in public/ from one template (run once; pages are committed).
# Each page: shared head, a <main> body, and one ES module in js/pages/.
import pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent / "public"
HEAD = """<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{title}</title>
  <meta name="description" content="{desc}">
  <meta name="theme-color" content="#0b6b4f">
  <link rel="icon" href="favicon.svg" type="image/svg+xml">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600;700&display=swap">
  <link rel="stylesheet" href="https://unpkg.com/@phosphor-icons/web@2.1.1/src/regular/style.css">
  <link rel="stylesheet" href="https://unpkg.com/@phosphor-icons/web@2.1.1/src/fill/style.css">
  <link rel="stylesheet" href="css/tokens.css">
  <link rel="stylesheet" href="css/app.css">
  <link rel="stylesheet" href="css/pages.css">
  <script type="module" src="js/pages/{script}.js"></script>
</head>
<body class="{cls}">
{body}
</body>
</html>
"""
DESC = "Part-time and short-term work for IUB students, from local businesses our team has checked."
pages = {}
def page(name, title, cls, body, script=None):
    pages[name] = HEAD.format(title=title, desc=DESC, script=script or name, cls=cls, body=body.strip("\n"))

page("index", "Gig Hub: Student Work in Dhaka", "home", """
  <main id="main">
    <section class="hero">
      <div class="container">
        <div class="hero-copy">
          <h1>Student work with the terms <em>up front.</em></h1>
          <p class="lead">See the pay, the place and the safety notes before you apply. Every listing is checked by our team first.</p>
          <div class="ctas">
            <a class="btn btn-primary btn-lg" href="jobs.html">Find work <i class="ph ph-arrow-right"></i></a>
            <a class="btn btn-secondary btn-lg" href="#employers">Hire students</a>
          </div>
          <p class="live" id="live" aria-live="polite"></p>
        </div>
        <div class="card-stack" id="stack" aria-label="Latest listings"></div>
      </div>
    </section>

    <section class="search-band">
      <div class="container">
        <form class="search-box" action="jobs.html" role="search">
          <label class="sr-only" for="hq">Search jobs</label>
          <div class="input-icon"><i class="ph ph-magnifying-glass"></i><input class="input" id="hq" name="q" type="search" placeholder="Try barista, tutor, data entry"></div>
          <label class="sr-only" for="harea">Area</label>
          <select class="input" id="harea" name="area"><option value="">Any area</option></select>
          <button class="btn btn-primary">Search</button>
        </form>
        <div class="chip-row" id="cats"></div>
      </div>
    </section>

    <section class="two-kinds">
      <div class="container">
        <h2 class="big reveal">Regular hours or a one-day gig. Both are here.</h2>
        <div class="cols">
          <div class="reveal" style="--i:1"><div class="col-head"><h3>Regular work</h3><a class="link small" href="jobs.html?type=part_time,full_time,internship,contract,seasonal">See all</a></div><div class="stack" id="regular"></div></div>
          <div class="reveal" style="--i:2"><div class="col-head"><h3>Short-term gigs</h3><a class="link small" href="jobs.html?type=one_time_gig,freelance,temporary">See all</a></div><div class="stack" id="gigs"></div></div>
        </div>
      </div>
    </section>

    <section class="how">
      <div class="container">
        <h2 class="big reveal">You apply. The employer chooses. Nobody races a timer.</h2>
        <ol class="reveal">
          <li><span class="ic"><i class="ph ph-paper-plane-tilt"></i></span><h3>Apply</h3><p>Send a short message. The job stays open for other students too.</p></li>
          <li><span class="ic"><i class="ph ph-hand-pointing"></i></span><h3>Get selected</h3><p>The employer reads every application and picks someone for each seat.</p></li>
          <li><span class="ic"><i class="ph ph-check-square-offset"></i></span><h3>Finish the work</h3><p>Mark it done with a note or photo. The employer confirms it.</p></li>
          <li><span class="ic"><i class="ph ph-receipt"></i></span><h3>Record the payment</h3><p>Either side marks it paid or not paid. Both of you see the same status.</p></li>
        </ol>
      </div>
    </section>

    <section class="safety" id="safety">
      <div class="container">
        <span class="eyebrow">Safety and trust</span>
        <h2 class="big reveal">Built around the two questions students asked most.</h2>
        <div class="bento">
          <div class="b-check reveal">
            <ul>
              <li style="--n:0"><i class="ph-fill ph-check-circle"></i>Website or business page</li>
              <li style="--n:1"><i class="ph-fill ph-check-circle"></i>Google Maps listing</li>
              <li style="--n:2"><i class="ph-fill ph-check-circle"></i>Trade licence number</li>
              <li style="--n:3"><i class="ph-fill ph-check-circle"></i>Every new listing reviewed</li>
            </ul>
            <div><h3>Every employer is checked</h3><p>Businesses show us proof they are real. New and changed jobs wait for review before students see them.</p></div>
          </div>
          <div class="b-terms reveal" style="--i:1">
            <div class="mini">
              <div><span>Pay</span><strong>BDT 130 / hour</strong></div>
              <div><span>Paid by</span><strong>Cash</strong></div>
              <div><span>Place</span><strong>At the business</strong></div>
              <div><span>Ends</span><strong>10 pm, rickshaw paid</strong></div>
            </div>
            <div><h3>Will I be paid? Where am I going?</h3><p>Pay, payment method, location and the employer's safety note sit above the Apply button on every job.</p></div>
          </div>
          <div class="b-report reveal" style="--i:2"><i class="ph ph-flag big-ic"></i><h3>Report a problem</h3><p>Unsafe place, a fake listing or missing pay. Our team reviews every report.</p></div>
          <div class="b-uni reveal" style="--i:3"><i class="ph ph-buildings big-ic"></i><h3>A university path for serious cases</h3><p>Serious disputes can be escalated to IUB. IUB does not guarantee pay or jobs.</p></div>
        </div>
      </div>
    </section>

    <section class="employers" id="employers">
      <div class="container">
        <div class="emp reveal">
          <div class="seat-demo" aria-hidden="true">
            <div class="panel">
              <div class="row" style="justify-content:space-between"><strong style="font-size:15px">Event registration desk</strong><span class="pill ok">Open</span></div>
              <div class="big-pips" id="seatDemo"><span><i class="ph ph-check"></i></span><span><i class="ph ph-check"></i></span><span><i class="ph ph-check"></i></span><span><i class="ph ph-check"></i></span></div>
              <div class="applicant-line"><span class="avatar">NJ</span><span class="bar"></span><span class="pill ok">Selected</span></div>
              <div class="applicant-line"><span class="avatar">AH</span><span class="bar short"></span><span class="pill">Applied</span></div>
            </div>
          </div>
          <div class="copy">
            <h2>Hiring for a shift or a one-day task?</h2>
            <p class="muted">Post the job once, read every application and pick the students you want.</p>
            <ul>
              <li><i class="ph ph-check"></i>Part-time, internship, freelance, seasonal or one-time work</li>
              <li><i class="ph ph-check"></i>Hire one student or fill several seats</li>
              <li><i class="ph ph-check"></i>A verified badge once we have checked your business</li>
            </ul>
            <div><a class="btn btn-primary btn-lg" href="login.html?portal=business&mode=register">Hire students</a></div>
          </div>
        </div>
      </div>
    </section>
  </main>""", script="home")

page("jobs", "Find Work", "jobs-page", """
  <main class="container" id="main">
    <div class="page-head">
      <div><h1>Find work</h1><p>Only listings our team has checked are shown here.</p></div>
      <button class="btn btn-secondary filter-toggle" id="filterToggle" aria-controls="filters" aria-expanded="false"><i class="ph ph-sliders-horizontal"></i>Filters</button>
    </div>
    <div class="layout">
      <aside class="filters" id="filters" aria-label="Filters">
        <div class="field"><label for="q">Keyword</label><div class="input-icon"><i class="ph ph-magnifying-glass"></i><input class="input" id="q" type="search" placeholder="Title, business or skill"></div></div>
        <fieldset><legend>Employment type</legend><div class="chip-row" data-filter="type"></div></fieldset>
        <fieldset><legend>Place of work</legend><div class="chip-row" data-filter="location_type"></div></fieldset>
        <fieldset><legend>Arrangement</legend><div class="chip-row" data-filter="arrangement"></div></fieldset>
        <div class="field"><label for="category">Category</label><select class="input" id="category"><option value="">All categories</option></select></div>
        <div class="field"><label for="pay_structure">Pay structure</label><select class="input" id="pay_structure"><option value="">Any</option><option value="hourly">Hourly</option><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option><option value="fixed">Fixed</option></select></div>
        <div class="field"><label for="area">Area</label><select class="input" id="area"><option value="">Any area</option></select></div>
        <button class="btn btn-ghost" id="clear" type="button"><i class="ph ph-x"></i>Clear filters</button>
      </aside>
      <section aria-label="Results">
        <div class="results-bar"><span id="count" aria-live="polite"></span><label>Sort <select class="input" id="sort"><option value="new">Newest</option><option value="deadline">Deadline soonest</option><option value="pay">Highest pay</option></select></label></div>
        <div class="results" id="results"></div>
        <div class="load-more" id="more"></div>
      </section>
    </div>
  </main>""")

page("job", "Job Details", "job-page", """
  <main class="container" id="main"><div id="page"><div class="skeleton" style="height:28px;width:40%;margin-top:48px"></div><div class="skeleton" style="height:44px;width:70%;margin-top:16px"></div></div></main>""")

page("login", "Log In", "auth-page", """
  <main class="auth" id="main">
    <div class="auth-form"><div class="inner" id="inner"></div></div>
    <div class="auth-side" aria-hidden="true"><div class="rings"><span></span><span></span><span></span><span></span></div><div class="side-copy" id="sideCopy"></div></div>
  </main>""")

page("forgot", "Reset Password", "auth-page", """
  <main class="narrow" id="main">
    <div><h1 style="font-size:var(--fs-xl)">Forgot your password?</h1><p class="muted" style="margin-top:6px">Enter your account email. If it exists, we send a link to choose a new password.</p></div>
    <form id="form" class="stack" novalidate>
      <div class="field"><label for="email">Email</label><input class="input" id="email" name="email" type="email" autocomplete="email" required><span class="error"></span></div>
      <div class="form-error"></div>
      <button class="btn btn-primary btn-lg btn-block">Send reset link</button>
      <a class="link small" href="login.html" style="text-align:center">Back to log in</a>
    </form>
  </main>""")

page("reset", "Choose a Password", "auth-page", """
  <main class="narrow" id="main">
    <div><h1 style="font-size:var(--fs-xl)">Choose a new password</h1><p class="muted" style="margin-top:6px">Use at least 8 characters.</p></div>
    <form id="form" class="stack" novalidate>
      <div class="field"><label for="new_password">New password</label><input class="input" id="new_password" name="new_password" type="password" autocomplete="new-password" minlength="8" required><span class="error"></span></div>
      <div class="form-error"></div>
      <button class="btn btn-primary btn-lg btn-block">Save password</button>
    </form>
  </main>""")

page("student", "My Work", "dash", """
  <main class="container" id="main">
    <div class="page-head"><div><h1 id="greet">My work</h1><p id="summary"></p></div></div>
    <div class="grid">
      <section aria-labelledby="workTitle"><div class="section-head"><h2 class="section-title" id="workTitle">Your work</h2></div><div id="work" class="stack"></div></section>
      <aside class="side">
        <section><h2>Applications</h2><div id="apps"></div></section>
        <section><h2 id="recTitle">Matches your skills</h2><div class="stack" id="rec"></div></section>
      </aside>
    </div>
  </main>""")

page("business", "Business Dashboard", "biz", """
  <main class="container shell" id="main">
    <aside class="side-nav" aria-label="Your jobs">
      <div id="acct"></div>
      <div class="head"><h2>Your jobs</h2><a class="btn btn-primary btn-sm" href="post.html"><i class="ph ph-plus"></i>Post a job</a></div>
      <nav class="job-list" id="jobList"></nav>
    </aside>
    <section id="manage" aria-live="polite"></section>
  </main>""")

page("post", "Post a Job", "post-page", """
  <main class="container" id="main">
    <div class="page-head"><div><h1 id="title">Post a job</h1><p id="intro">Students see the pay, place and safety note before they apply, so be specific. New listings go live after our team reviews them, usually within one working day.</p></div></div>
    <div class="grid">
      <form id="form" novalidate>
        <div id="formTop"></div>
        <section class="group">
          <h2>The work</h2>
          <div class="field"><label for="f-title">Job title</label><input class="input" id="f-title" name="title" maxlength="120" required><span class="error"></span></div>
          <div class="form-grid">
            <div class="field"><label for="f-type">Employment type</label><select class="input" id="f-type" name="employment_type"><option value="part_time">Part-time</option><option value="full_time">Full-time</option><option value="temporary">Temporary</option><option value="internship">Internship</option><option value="freelance">Freelance</option><option value="contract">Contract</option><option value="one_time_gig">One-time gig</option><option value="seasonal">Seasonal</option></select></div>
            <div class="field"><label for="f-category">Category</label><input class="input" id="f-category" name="category" list="cats" maxlength="60" required><datalist id="cats"><option>Food and beverage</option><option>Tutoring</option><option>Events</option><option>Technology</option><option>Design and media</option><option>Marketing</option><option>Office and admin</option><option>Writing</option><option>Retail</option></datalist><span class="error"></span></div>
          </div>
          <div class="field"><label for="f-desc">Description</label><textarea class="input" id="f-desc" name="description" maxlength="5000" required></textarea><span class="help">What the student will do, who they report to, and what a normal shift looks like. At least 20 characters.</span><span class="error"></span></div>
          <div class="form-grid">
            <div class="field"><label for="f-skills">Skills</label><input class="input" id="f-skills" name="skills" placeholder="Customer service, Excel"><span class="help">Separate with commas.</span></div>
            <div class="field"><label for="f-exp">Experience</label><input class="input" id="f-exp" name="experience" maxlength="300" placeholder="None needed"></div>
          </div>
        </section>
        <section class="group">
          <h2>Pay</h2>
          <p class="hint">Gig Hub does not handle money. This tells students what you will pay and how.</p>
          <div class="form-grid three">
            <div class="field"><label for="f-pay">Amount</label><div class="input-group"><span class="addon">BDT</span><input class="input" id="f-pay" name="pay_amount" inputmode="decimal" required></div><span class="error"></span></div>
            <div class="field"><label for="f-structure">Per</label><select class="input" id="f-structure" name="pay_structure"><option value="hourly">Hour</option><option value="daily">Day</option><option value="weekly">Week</option><option value="monthly">Month</option><option value="fixed">Fixed total</option></select></div>
            <div class="field"><label for="f-method">Paid by</label><select class="input" id="f-method" name="pay_method"><option value="cash">Cash</option><option value="bkash">bKash</option><option value="nagad">Nagad</option><option value="bank_transfer">Bank transfer</option><option value="other">Other agreed method</option></select></div>
          </div>
          <div class="field" id="methodNote" hidden><label for="f-mnote">Describe the payment method</label><input class="input" id="f-mnote" name="pay_method_note" maxlength="120"></div>
        </section>
        <section class="group">
          <h2>Place and safety</h2>
          <div class="form-grid">
            <div class="field"><label for="f-loc">Where is the work?</label><select class="input" id="f-loc" name="location_type"><option value="business_premises">At the business</option><option value="other_place">Other agreed place</option><option value="online">Online</option><option value="private_home">Private home</option></select></div>
            <div class="field"><label for="f-arr">Arrangement</label><select class="input" id="f-arr" name="work_arrangement"><option value="">Choose automatically</option><option value="on_site">On-site</option><option value="remote">Remote</option><option value="hybrid">Hybrid</option></select></div>
          </div>
          <div id="homeWarn" hidden class="banner warn"><i class="ph-fill ph-warning"></i><div><strong>Students will see a private-home warning</strong><p>Say who else will be present, and consider a first session with a parent or guardian in the room.</p></div></div>
          <div class="form-grid">
            <div class="field"><label for="f-location">Location shown to students</label><input class="input" id="f-location" name="location_text" maxlength="200" required><span class="help">Students read this before they apply.</span><span class="error"></span></div>
            <div class="field"><label for="f-area">Area</label><input class="input" id="f-area" name="area" list="areas" maxlength="80"><datalist id="areas"></datalist></div>
          </div>
          <div class="field"><label for="f-safety">Safety note</label><textarea class="input" id="f-safety" name="safety_note" maxlength="1000" style="min-height:84px"></textarea><span class="help">Late hours, transport, who supervises, anything that helps a student decide.</span></div>
        </section>
        <section class="group">
          <h2>Schedule and seats</h2>
          <div class="field"><label for="f-schedule">Schedule</label><input class="input" id="f-schedule" name="schedule" maxlength="200" placeholder="Fri and Sat, 4 pm to 10 pm"></div>
          <div class="form-grid three">
            <div class="field"><label for="f-start">Start date</label><input class="input" type="date" id="f-start" name="start_date"></div>
            <div class="field"><label for="f-end">End date</label><input class="input" type="date" id="f-end" name="end_date"><span class="error"></span></div>
            <div class="field"><label for="f-deadline">Apply by</label><input class="input" type="date" id="f-deadline" name="deadline" required><span class="error"></span></div>
          </div>
          <div class="field" style="max-width:200px"><label for="f-vac">Seats</label><input class="input" type="number" min="1" max="100" id="f-vac" name="vacancies" value="1" required><span class="help">How many students you will hire.</span><span class="error"></span></div>
        </section>
        <div class="form-error"></div>
        <div class="row"><button class="btn btn-primary btn-lg" id="submitBtn">Submit for review</button><a class="btn btn-ghost btn-lg" href="business.html">Cancel</a></div>
        <p class="note-text">Clearly illegal or unsafe work is not allowed and will be removed. Listings close automatically after the apply-by date, and we will notify you.</p>
      </form>
      <aside class="preview" aria-label="Preview"><h2>Students will see</h2><div id="preview"></div><div class="banner info"><i class="ph ph-shield-check"></i><p>Your listing appears with this card in search after review. Pay, place and the safety note also sit above the Apply button on the full page.</p></div></aside>
    </div>
  </main>""")

page("admin", "Review", "admin-page", """
  <main class="container" id="main">
    <div class="page-head"><div><h1>Review</h1><p>Verify employers and listings, and handle reports. Admins never hire or pay.</p></div></div>
    <div class="stats" id="stats"></div>
    <div class="tabs" role="tablist">
      <button role="tab" aria-selected="true" data-tab="jobs">Job queue <span class="n" id="n-jobs">0</span></button>
      <button role="tab" aria-selected="false" data-tab="employers">Employers <span class="n" id="n-employers">0</span></button>
      <button role="tab" aria-selected="false" data-tab="reports">Reports <span class="n" id="n-reports">0</span></button>
      <button role="tab" aria-selected="false" data-tab="users">Users</button>
    </div>
    <div class="queue" id="tab-jobs"></div>
    <div class="queue" id="tab-employers" hidden></div>
    <div class="queue" id="tab-reports" hidden></div>
    <div class="queue" id="tab-users" hidden></div>
  </main>""")

page("university", "Escalated Reports", "admin-page", """
  <main class="container" id="main">
    <div class="page-head"><div><h1>Escalated reports</h1><p>Reports the Gig Hub team escalated to the university. You can read them and add notes. Pay and employment are not guaranteed by IUB.</p></div></div>
    <div class="queue" id="list"></div>
  </main>""")

page("account", "Your Account", "account", """
  <main class="container" id="main">
    <div class="page-head"><div><h1>Account</h1><p id="acctSub"></p></div></div>
    <div class="grid">
      <section class="stack" style="gap:var(--s-10)">
        <div id="profileBox"></div>
        <div id="reportsBox"></div>
      </section>
      <aside class="stack" style="gap:var(--s-6)">
        <div class="surface pad">
          <h2 class="section-title" style="font-size:var(--fs-md);margin-bottom:12px">Change password</h2>
          <form id="pwForm" class="stack" novalidate>
            <div class="field"><label for="cur">Current password</label><input class="input" id="cur" name="current_password" type="password" autocomplete="current-password"><span class="error"></span></div>
            <div class="field"><label for="npw">New password</label><input class="input" id="npw" name="new_password" type="password" autocomplete="new-password"><span class="error"></span></div>
            <div class="form-error"></div>
            <button class="btn btn-secondary">Change password</button>
          </form>
        </div>
        <button class="btn btn-ghost" id="logout2"><i class="ph ph-sign-out"></i>Log out</button>
      </aside>
    </div>
  </main>""")

page("notifications", "Notifications", "account", """
  <main class="container" id="main" style="max-width:760px">
    <div class="page-head"><div><h1>Notifications</h1></div><button class="btn btn-secondary btn-sm" id="markAll">Mark all read</button></div>
    <div class="surface notif-list" id="list"></div>
  </main>""")

page("safety", "Safety and Trust", "safety-page", """
  <main class="container" id="main">
    <div class="page-head"><div><h1>Safety and trust</h1><p>How Gig Hub checks employers, what you see before you apply, and what to do when something goes wrong.</p></div></div>
    <div class="prose">
      <h2>Before you go</h2>
      <ul>
        <li>Read the pay, the payment method, the location and the employer's safety note. They are always shown above the Apply button.</li>
        <li>For in-person work, meet in a public place first when you can. Tell a friend where you are going and when you expect to finish.</li>
        <li>Private-home jobs carry a warning. Ask who else will be present, and use a trial session to decide.</li>
        <li>You never have to accept a job. Applying does not commit you, and there is no timer.</li>
      </ul>
      <h2 id="verification">How verification works</h2>
      <p>Every business and company shows us proof that it is real: a website, a business page, a Google Maps listing or a trade licence number. Our team checks it by hand. New listings, and changes to pay, place, safety note or schedule, are reviewed before students see them. Verification is a check by our team, not a government registry lookup.</p>
      <h2 id="report">If something goes wrong</h2>
      <ul>
        <li>Use <b>Report this listing</b> on any job for an unsafe place, an illegal task or a misleading listing.</li>
        <li>If you were not paid, mark the payment as not paid in My work and send a non-payment report.</li>
        <li>Our team reviews every report. Serious cases can be escalated to the university.</li>
        <li>In an emergency, call 999. Gig Hub is not an emergency service.</li>
      </ul>
      <h2>The university's role</h2>
      <p>IUB supports Gig Hub with an escalation path for serious safety or payment disputes. The university is not the employer and does not guarantee pay, safety or employment.</p>
      <h2 id="privacy">Privacy</h2>
      <p>Employers see your name, university, skills and message when you apply. Your phone number is shared only with an employer who selects you. Gig Hub never asks for card numbers, wallet PINs or national ID images. Passwords are stored as one-way hashes.</p>
      <h2>Money</h2>
      <p>Gig Hub does not hold or send money. Pay is settled directly between you and the employer by the method shown on the listing. Both of you can record whether it was paid.</p>
    </div>
  </main>""", script="static")

page("404", "Page Not Found", "error", """
  <main class="container error-page" id="main"><div class="stack" style="justify-items:center"><span class="empty"><span class="ic"><i class="ph ph-signpost"></i></span></span><h1 style="font-size:var(--fs-2xl)">Page not found</h1><p class="muted">The page you were looking for does not exist or was moved.</p><a class="btn btn-primary" href="index.html">Go home</a></div></main>""", script="static")

for name, html in pages.items():
    (ROOT / f"{name}.html").write_text(html)
print("wrote", len(pages), "pages")
