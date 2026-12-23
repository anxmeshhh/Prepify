// Made-up pages shaped like what each reader in content.js expects, and what should come out of them.
// They can't show that today's live sites still look like this. `none` lists text that must never be a question.
const page = (title, body) => `<html><head><title>${title}</title></head><body><header><nav><a href="/">Home</a><a href="/jobs">Jobs</a><button>Sign in</button></nav></header>${body}
<footer><h3>Related articles</h3><ul><li><a href="/other">Want more interview questions?</a></li></ul><p>Have feedback? Contact us</p></footer></body></html>`;

module.exports = {
  Glassdoor: {
    url: 'https://www.glassdoor.co.in/Interview/TCS-Interview-Questions-E13461.htm',
    html: page('TCS Interview Questions', `<main><h1>TCS Interview Questions</h1><h2>Interview questions</h2><p>Filter by job title</p>
      <div data-test="InterviewList">
      <div class="card"><div><span>12 Mar 2026</span></div><h2 data-test="title">Software Engineer Interview</h2><div>Anonymous interview candidate</div>
        <div>Bengaluru</div><div><span>No offer</span><span>Positive experience</span><span>Average interview</span></div>
        <div><h3>Application</h3><p>I applied online. The process took 2 weeks.</p></div>
        <div><h3>Interview</h3><p>Two rounds. The first was coding and the second was HR.</p></div>
        <div><h3>Interview questions [2]</h3><div><div><h4>Question 1</h4><p>What is SQL?</p><a>Answer question</a></div>
          <div><h4>Question 2</h4><p>Reverse a linked list</p><div><h5>1 Answer</h5><p>Use three pointers and walk the list once.</p></div></div></div></div>
        <div><button>Helpful</button><button>Share</button></div></div>
      <div class="card"><div><span>2 weeks ago</span></div><h2 data-test="title">Data Analyst Interview</h2><div>Anonymous employee</div>
        <div><span>Accepted offer</span><span>Difficult interview</span></div>
        <div><h3>Interview</h3><p>One technical round with a panel.</p></div>
        <div><h3>Interview questions [1]</h3><div><div><h4>Question 1</h4><p>Tell me about yourself</p><a>Answer question</a></div></div></div>
        <div><button>Helpful</button></div></div></div></main>`),
    experiences: [
      { role: 'Software Engineer', date: '12 Mar 2026', outcome: 'No offer', difficulty: 'Average interview', location: 'Bengaluru', rounds: [], questions: ['What is SQL?', 'Reverse a linked list'] },
      { role: 'Data Analyst', date: '2 weeks ago', outcome: 'Accepted offer', difficulty: 'Difficult interview', location: '', rounds: [], questions: ['Tell me about yourself'] }],
    questions: [['What is SQL?', []], ['Reverse a linked list', ['Use three pointers']], ['Tell me about yourself', []]],
    none: [/filter by/i, /answer question/i, /helpful/i, /^question \d/i]
  },
  AmbitionBox: {
    url: 'https://www.ambitionbox.com/interviews/tcs-interview-questions',
    html: page('TCS Interview Questions', `<main><h1>TCS Interview Questions and Answers</h1>
      <div class="ab_interview"><h2>Assistant System Engineer Interview</h2><span>posted on 12/03/2026</span>
        <p>I applied via Campus Placement and was interviewed in Nov 2025. There were 3 interview rounds.</p>
        <div><h3>Round 1 - Aptitude Test</h3><p>Quant and verbal, 60 minutes</p></div>
        <div><h3>Round 2 - Technical</h3><p>(2 Questions)</p><div><div><p>Q1. What is SQL?</p><p>Ans. SQL is a language for querying databases.</p></div>
          <div><p>Q2. Explain the four pillars of OOP</p><a>Add your answer</a></div></div></div>
        <div><h3>Round 3 - HR</h3><p>(1 Question)</p><div><div><p>Q1. Why TCS?</p><a>Add your answer</a></div></div></div>
        <div><h3>Interview Preparation Tips</h3><p>Revise DBMS basics.</p></div>
        <div><h4>Skills evaluated in this interview</h4><p>SQL</p></div></div>
      <div class="ab_interview"><h2>Developer Interview</h2><span>posted on 5 Jan 2026</span><span>Selected</span>
        <p>I applied via Naukri.com. There was 1 interview round.</p>
        <div><h3>Round 1 - One-on-one</h3><p>(1 Question)</p><div><div><p>Q1. What is a deadlock?</p></div></div></div></div></main>`),
    experiences: [
      { role: 'Assistant System Engineer', date: '12/03/2026', outcome: '', difficulty: '', location: '', rounds: ['Round 1 - Aptitude Test', 'Round 2 - Technical', 'Round 3 - HR'], questions: ['What is SQL?', 'Explain the four pillars of OOP', 'Why TCS?'], tips: 'Revise DBMS basics.' },
      { role: 'Developer', date: '5 Jan 2026', outcome: 'Selected', difficulty: '', location: '', rounds: ['Round 1 - One-on-one'], questions: ['What is a deadlock?'] }],
    questions: [['What is SQL?', ['SQL is a language'], 'Technical'], ['Explain the four pillars of OOP', [], 'Technical'], ['Why TCS?', [], 'HR'], ['What is a deadlock?', [], 'One-on-one']],
    none: [/add your answer/i, /skills evaluated/i, /^\(\d/]
  },
  Indeed: {
    url: 'https://in.indeed.com/cmp/Zoho/interviews',
    html: page('Zoho interviews', `<main><h1>Zoho interview questions</h1><div data-testid="list">
      <div><h3>Software Developer Interview</h3><span>Chennai</span><span>8 February 2026</span><span>Difficult interview</span>
        <div><h4>Interview process</h4><p>Five rounds, mostly coding on paper.</p></div>
        <div><h4>Interview questions</h4><ul><li>Print a spiral matrix</li><li>What is a pointer?</li></ul></div><button>Report</button></div>
      <div><h3>QA Tester Interview</h3><span>January 2026</span>
        <div><h4>Interview process</h4><p>Written test then HR.</p></div>
        <div><h4>Interview questions</h4><ul><li>What is regression testing?</li></ul></div><button>Report</button></div></div></main>`),
    experiences: [
      { role: 'Software Developer', date: '8 February 2026', outcome: '', difficulty: 'Difficult interview', location: 'Chennai', rounds: [], questions: ['Print a spiral matrix', 'What is a pointer?'] },
      { role: 'QA Tester', date: 'January 2026', outcome: '', difficulty: '', location: '', rounds: [], questions: ['What is regression testing?'] }],
    questions: [['Print a spiral matrix', []], ['What is a pointer?', []], ['What is regression testing?', []]],
    none: [/^report$/i]
  },
  GeeksforGeeks: {
    url: 'https://www.geeksforgeeks.org/amazon-interview-experience-for-sde-1/', job: { reading: true },
    html: page('Amazon Interview Experience for SDE-1 - GeeksforGeeks', `<main><article><h1>Amazon Interview Experience for SDE-1</h1><div>Last Updated : 11 Mar, 2026</div>
      <div class="text"><p>I applied through a referral. There were three rounds in all.</p>
      <h2>Round 1: Online Assessment (90 minutes)</h2><p>There were two coding problems.</p>
      <ol><li>Given an array of n integers and a number k, find the maximum sum of any subarray of size k.<br>Input: 1 2 3 4, k = 2<br>Output: 7</li><li>Find the first non-repeating character in a string.</li></ol>
      <p><strong>Round 2: Technical Interview</strong></p><p>The interviewer was friendly and asked about my projects.</p><ul><li>What is a deadlock?</li><li>How does a HashMap work? What is its worst case?</li></ul>
      <h2>Round 3: HR Interview</h2><p>Usual questions.</p><ul><li>Tell me about yourself</li><li>Why Amazon?</li><li>What is a deadlock?</li></ul>
      <h2>Interview Preparation Tips</h2><p>Practise graphs every day.</p>
      <p><strong>Verdict:</strong> Selected</p></div>
      <div class="related"><h3>Related Interview Experiences</h3><ul><li><a href="/x">Are you ready for the Google interview?</a></li><li><a href="/y">Flipkart Interview Experience</a></li></ul></div>
      <p>Whether you are preparing for your first job interview or aiming to upskill, ready to join our course?</p></article></main>`),
    experiences: [{ role: 'Amazon Interview Experience for SDE-1', date: '11 Mar, 2026', outcome: 'Selected', difficulty: '', location: '',
      rounds: ['Round 1: Online Assessment (90 minutes)', 'Round 2: Technical Interview', 'Round 3: HR Interview'], tips: 'Practise graphs every day.',
      questions: ['Given an array of n integers and a number k, find the maximum sum of any subarray of size k. Input: 1 2 3 4, k = 2 Output: 7', 'Find the first non-repeating character in a string.',
        'What is a deadlock?', 'How does a HashMap work? What is its worst case?', 'Tell me about yourself', 'Why Amazon?'] }],
    questions: [['Given an array of n integers and a number k, find the maximum sum of any subarray of size k. Input: 1 2 3 4, k = 2 Output: 7', [], 'Online Assessment'], ['Find the first non-repeating character in a string.', [], 'Online Assessment'],
      ['What is a deadlock?', [], 'Technical', ['HR Interview']], ['How does a HashMap work? What is its worst case?', [], 'Technical'], ['Tell me about yourself', [], 'HR'], ['Why Amazon?', [], 'HR']],
    none: [/google interview/i, /join our course/i, /flipkart/i]
  },
  Code360: {
    url: 'https://www.naukri.com/code360/interview-experiences/wipro/wipro-interview-experience-1', job: { reading: true },
    html: page('Wipro interview experience', `<main><h1>Wipro interview experience Fresher - Project Engineer</h1><div>Posted: 3 Feb 2026</div><div>Outcome: Rejected</div>
      <div><h2>Interview Preparation Journey</h2><p>I practised for two months.</p></div>
      <div><h2>Interview Rounds</h2>
      <div><h3>Round 1</h3><p>Medium</p><p>Online Coding Test</p><p>Duration 60 mins</p><div><h4>1. Two Sum</h4><p>You are given an array and a target. Return the indices of two numbers that add up to the target.</p><button>Try solving now</button></div></div>
      <div><h3>Round 2</h3><p>Easy</p><p>HR Round</p><p>Duration 20 mins</p><div><h4>1. Basic HR Question</h4><p>Why should we hire you?</p></div></div></div>
      <div><h2>Tips</h2><p>Be confident.</p></div></main>`),
    experiences: [{ role: 'Wipro interview experience Fresher - Project Engineer', date: '3 Feb 2026', outcome: 'Rejected', difficulty: '', location: '', rounds: ['Round 1 - Online Coding Test', 'Round 2 - HR Round'],
      questions: ['Two Sum: You are given an array and a target. Return the indices of two numbers that add up to the target.', 'Why should we hire you?'] }],
    questions: [['Two Sum: You are given an array and a target. Return the indices of two numbers that add up to the target.', [], 'Online Coding Test'], ['Why should we hire you?', [], 'HR']],
    none: [/try solving/i, /^duration/i, /basic hr question$/i]
  },
  PrepInsta: {
    url: 'https://prepinsta.com/tcs/interview-questions/', job: { reading: true },
    html: page('TCS Interview Questions', `<main><div class="entry-content"><h1>TCS Interview Questions</h1><p>Page last updated.</p>
      <h3>Question 1. What is SQL?</h3><p>Answer: SQL is a query language.</p><ul><li>DDL</li><li>DML</li></ul>
      <h3>Q2. Tell me about yourself</h3><p>Start with your degree.</p>
      <h3>3. Difference between C and C++?</h3><pre>C is procedural
C++ is object oriented</pre>
      <h3>Also Read</h3><p>TCS NQT syllabus</p>
      <h3>Want to join our Prime course?</h3><p>Click here to enrol now</p>
      <h4>What is normalisation?</h4><p>Removing redundancy.</p><div><a>Next question</a></div></div></main>`),
    experiences: [],
    questions: [['What is SQL?', ['SQL is a query language']], ['Tell me about yourself', ['Start with your degree']], ['Difference between C and C++?', ['C is procedural']], ['What is normalisation?', ['Removing redundancy']]],
    none: [/prime course/i, /also read/i, /next question/i]
  },
  LeetCode: {
    url: 'https://leetcode.com/discuss/post/5551234/google-l4-interview-experience/', job: { reading: true },
    html: page('Google | L4 | Bangalore | Interview Experience - Discuss - LeetCode', `<main><div class="discuss-post"><h1>Google | L4 | Bangalore | Interview Experience</h1><time datetime="2026-03-02">Mar 02, 2026</time>
      <div class="content__body"><p>YOE: 3 years</p><p><strong>Phone Screen</strong></p><p>Given a binary tree, return the zigzag level order traversal of its nodes.</p>
      <p><strong>Onsite Round 1 (Coding)</strong></p><p>Implement an LRU cache with O(1) get and put.</p><p>Follow up: How would you make it thread safe?</p>
      <p><strong>Onsite Round 2 (System Design)</strong></p><p>Design a URL shortener.</p><p>Verdict: Rejected</p></div></div>
      <div class="comments"><p>Congrats! What was your notice period?</p></div></main>`),
    experiences: [{ role: 'Google | L4 | Bangalore | Interview Experience', date: 'Mar 02, 2026', outcome: 'Rejected', difficulty: '', location: '', rounds: ['Phone Screen', 'Onsite Round 1 (Coding)', 'Onsite Round 2 (System Design)'],
      questions: ['Given a binary tree, return the zigzag level order traversal of its nodes.', 'Implement an LRU cache with O(1) get and put.', 'How would you make it thread safe?', 'Design a URL shortener.'] }],
    questions: [['Given a binary tree, return the zigzag level order traversal of its nodes.', [], 'Phone Screen'], ['Implement an LRU cache with O(1) get and put.', [], 'Coding'], ['How would you make it thread safe?', [], 'Coding'], ['Design a URL shortener.', [], 'System Design']],
    none: [/notice period/i, /^verdict/i, /^yoe/i]
  },
  Reddit: {
    url: 'https://old.reddit.com/r/developersIndia/comments/abc/infosys_sp_interview_experience/', job: { reading: true },
    html: page('Infosys SP interview experience : developersIndia', `<div id="siteTable"><div class="thing link" data-subreddit="developersIndia" data-score="42" data-comments-count="7">
      <div class="entry"><a class="title" href="/r/x">Infosys SP interview experience</a><time datetime="2026-01-15T10:00:00+00:00">11 months ago</time>
      <div class="usertext-body"><p>Had my interview yesterday. They asked:</p><ol><li>What is polymorphism?</li><li>Write a query to find the second highest salary</li></ol><p>Has anyone got the offer letter? When will results come?</p><p>Edit: I got rejected.</p></div></div></div></div>
      <div class="commentarea"><div class="sitetable"><div class="thing comment"><div class="entry"><span class="score unvoted" title="9">9 points</span><div class="usertext-body"><p>They asked me about joins too.</p></div></div></div></div></div>`),
    experiences: [{ role: 'Infosys SP interview experience', date: '2026-01-15', outcome: 'Rejected', difficulty: '', location: 'r/developersIndia', rounds: [], questions: ['What is polymorphism?', 'Write a query to find the second highest salary'],
      url: 'https://www.reddit.com/r/developersIndia/comments/abc/infosys_sp_interview_experience/' }],
    questions: [['What is polymorphism?', []], ['Write a query to find the second highest salary', []]],
    none: [/offer letter/i, /results come/i]
  },

  // ---------- a second page per reader, laid out differently and written before the reader was tuned on it ----------
  'Glassdoor 2': {
    url: 'https://www.glassdoor.com/Interview/Zoho-Interview-Questions-E300.htm',
    html: page('Zoho Interview Questions', `<main><div><h1>Zoho Interview Questions</h1></div><section><h2>Zoho interview details</h2><p>Difficulty is based on 200 ratings</p></section><ul>
      <li class="x"><div><h2>Member Technical Staff Interview</h2><span>a month ago</span><p>Anonymous interview candidate in Chennai</p><span>Declined offer</span><span>Neutral experience</span><span>Easy interview</span></div>
        <div><span>Interview</span><p>Walk-in drive. Three levels.</p><p>Level two took four hours.</p></div>
        <div><span>Interview questions [3]</span><div><div><span>Question 1</span><p>Past projects and tech stack</p><span>Answer question</span></div><div><span>Question 2</span><p>Given a matrix of size 3. Find its transpose.<br>Input: 1 2 3<br>Output: 1</p></div><div><span>Question 3</span><p>Why Zoho?</p><span>2 Answers</span><p>I like the product.</p></div></div></div></li>
      <li class="x"><div><h2>Technical Support Engineer Interview</h2><span>Mar 2026</span></div><div><span>Interview</span><p>Only one call with HR.</p></div></li></ul></main>`),
    experiences: [
      { role: 'Member Technical Staff', date: 'a month ago', outcome: 'Declined offer', difficulty: 'Easy interview', location: 'Chennai', rounds: [], questions: ['Past projects and tech stack', 'Given a matrix of size 3. Find its transpose. Input: 1 2 3 Output: 1', 'Why Zoho?'] },
      { role: 'Technical Support Engineer', date: 'Mar 2026', outcome: '', difficulty: '', location: '', rounds: [], questions: [] }],
    questions: [['Past projects and tech stack', []], ['Given a matrix of size 3. Find its transpose. Input: 1 2 3 Output: 1', []], ['Why Zoho?', ['I like the product']]],
    none: [/^answer/i, /ratings/i]
  },
  'AmbitionBox 2': {
    url: 'https://www.ambitionbox.com/interviews/infosys-interview-questions',
    html: page('Infosys Interview Questions', `<main><h1>Infosys Interview Questions, Process and Tips</h1><div><h2>Top Infosys interview questions</h2><div><p>Q1. What is normalization in DBMS?</p><p>Ans. Organising data to reduce redundancy.</p></div></div>
      <div class="c"><h2>Systems Engineer Interview Questions &amp; Answers</h2><p>I applied via Company Website and was interviewed in Mar 2026. There were 2 interview rounds.</p>
        <div><div>Round 1 - Coding Test</div><p>Two problems on HackerRank.</p><p>Q1. Given two strings, check whether they are anagrams.</p><p>Input: listen silent</p><p>Output: true</p></div>
        <div><div>Round 2 - Technical</div><p>Panel of two.</p><p>Q1. Difference between DELETE and TRUNCATE</p><p>Ans. DELETE removes rows one by one.</p><p>TRUNCATE empties the table.</p><p>Q2. What is a primary key?</p></div>
        <div><div>Topics to prepare for Infosys Systems Engineer interview:</div><ul><li>DBMS</li><li>Java</li></ul></div></div></main>`),
    experiences: [{ role: 'Systems Engineer', date: 'Mar 2026', outcome: '', difficulty: '', location: '', rounds: ['Round 1 - Coding Test', 'Round 2 - Technical'],
      questions: ['Given two strings, check whether they are anagrams. Input: listen silent Output: true', 'Difference between DELETE and TRUNCATE', 'What is a primary key?'] }],
    questions: [['What is normalization in DBMS?', ['Organising data']], ['Given two strings, check whether they are anagrams. Input: listen silent Output: true', [], 'Coding Test'], ['Difference between DELETE and TRUNCATE', ['DELETE removes rows'], 'Technical'], ['What is a primary key?', [], 'Technical']],
    none: [/topics to prepare/i, /^java$/i, /^dbms$/i]
  },
  'Indeed 2': {
    url: 'https://in.indeed.com/cmp/Wipro/interviews',
    html: page('Wipro interviews', `<main><h1>Interviews at Wipro</h1><div><h2>Project Engineer Interview</h2><p>Pune, Maharashtra</p><p>3 weeks ago</p><p>Easy interview</p>
        <h3>Interview process</h3><p>Online test, then one technical round.</p><h3>Interview questions</h3><p>What is inheritance? What is polymorphism?</p><p>1. Explain joins 2. Explain indexing</p><h3>Tips</h3><p>Know your resume.</p></div></main>`),
    experiences: [{ role: 'Project Engineer', date: '3 weeks ago', outcome: '', difficulty: 'Easy interview', location: 'Pune, Maharashtra', rounds: [], tips: 'Know your resume.',
      questions: ['What is inheritance?', 'What is polymorphism?', 'Explain joins', 'Explain indexing'] }],
    questions: [['What is inheritance?', []], ['What is polymorphism?', []], ['Explain joins', []], ['Explain indexing', []]],
    none: []
  },
  'GeeksforGeeks 2': {
    url: 'https://www.geeksforgeeks.org/microsoft-interview-experience-on-campus/', job: { reading: true },
    html: page('Microsoft Interview Experience | On-Campus - GeeksforGeeks', `<main><article><h1>Microsoft Interview Experience | On-Campus</h1><div>Last Updated : 23 Jul, 2025</div>
      <p>Microsoft visited our campus in August. 200 students applied and 50 were selected for the next round.</p>
      <p><b>1. Online Test:</b></p><p>Three questions on Codility.</p>
      <p>Q1. Count the number of islands in a grid.</p><p>Q2. Given a stream of characters, find the first unique one.</p>
      <p><b>2. Technical Round 1</b></p><p>He asked me to introduce myself. Then he asked: What is virtual memory? What is thrashing?</p>
      <p>Design a parking lot.</p><p>When I finished, he gave me feedback.</p>
      <p><b>3. HR Round</b></p><p>Where do you see yourself in five years?</p>
      <p>I was selected for the second round but did not get the final offer.</p><h2>Also Read</h2><ul><li>What is a pointer?</li></ul></article></main>`),
    experiences: [{ role: 'Microsoft Interview Experience | On-Campus', date: '23 Jul, 2025', outcome: '', difficulty: '', location: '', rounds: ['1. Online Test', '2. Technical Round 1', '3. HR Round'],
      questions: ['Count the number of islands in a grid.', 'Given a stream of characters, find the first unique one.', 'What is virtual memory?', 'What is thrashing?', 'Design a parking lot.', 'Where do you see yourself in five years?'] }],
    questions: [['Count the number of islands in a grid.', [], 'Online Test'], ['Given a stream of characters, find the first unique one.', [], 'Online Test'], ['What is virtual memory?', [], 'Technical'], ['What is thrashing?', [], 'Technical'], ['Design a parking lot.', [], 'Technical'], ['Where do you see yourself in five years?', [], 'HR']],
    none: [/pointer/i, /he asked/i, /feedback/i]
  },
  'Code360 2': {
    url: 'https://www.naukri.com/code360/interview-experiences/amazon/amazon-sde-2', job: { reading: true },
    html: page('Amazon interview experience SDE - 2', `<main><h1>Amazon interview experience SDE - 2</h1><p>Posted on 14 Nov 2025</p><h2>Interview Rounds</h2>
      <div><h3>Round 1</h3><p>Video Call</p><p>Technical Round</p><h4>1. Rotting Oranges</h4><p>Find the minimum time until no cell has a fresh orange.</p><h4>2. OOPS Question</h4><p>What are the SOLID principles?</p></div>
      <div><h3>Round 2</h3><p>System Design Round</p><h4>1. System Design Question</h4><p>Design a rate limiter.</p></div><h3>Similar interview experiences</h3><p>Google SDE</p></main>`),
    experiences: [{ role: 'Amazon interview experience SDE - 2', date: '14 Nov 2025', outcome: '', difficulty: '', location: '', rounds: ['Round 1 - Technical Round', 'Round 2 - System Design Round'],
      questions: ['Rotting Oranges: Find the minimum time until no cell has a fresh orange.', 'What are the SOLID principles?', 'Design a rate limiter.'] }],
    questions: [['Rotting Oranges: Find the minimum time until no cell has a fresh orange.', [], 'Technical'], ['What are the SOLID principles?', [], 'Technical'], ['Design a rate limiter.', [], 'System Design']],
    none: [/google/i]
  },
  'PrepInsta 2': {
    url: 'https://prepinsta.com/wipro/recruitment-process/', job: { reading: true },
    html: page('Wipro Recruitment Process', `<main><div class="entry-content"><h1>Wipro Recruitment Process 2026</h1><p>Wipro hires freshers through three rounds.</p><h2>Eligibility Criteria</h2><p>60% throughout.</p>
      <h2>Round 1: Online Assessment</h2><p>Aptitude, essay and coding.</p><h2>Round 2: Technical Interview</h2><ul><li>What is a foreign key?</li><li>Explain your final year project</li></ul><h2>Round 3: HR Interview</h2><p>Salary and location.</p>
      <h3>Frequently Asked Questions</h3><h4>Is there any negative marking in Wipro?</h4><p>No.</p><p>Join our Telegram channel for updates</p></div></main>`),
    experiences: [{ role: 'Wipro Recruitment Process 2026', date: '', outcome: '', difficulty: '', location: '', rounds: ['Round 1: Online Assessment', 'Round 2: Technical Interview', 'Round 3: HR Interview'], questions: ['What is a foreign key?', 'Explain your final year project'] }],
    questions: [['What is a foreign key?', [], 'Technical'], ['Explain your final year project', [], 'Technical']],
    none: [/negative marking/i, /telegram/i]
  },
  'LeetCode 2': {
    url: 'https://leetcode.com/discuss/interview-experience/99887/', job: { reading: true },
    html: page('Uber SDE 2 | Offer - LeetCode Discuss', `<main><div class="discuss-post"><h1>Uber SDE 2 | Hyderabad | Offer</h1><div class="content"><p>Status: 4 YOE at a startup</p><p>Interviewed last month, sharing to give back.</p>
      <h3>Machine Coding Round</h3><p>Build a splitwise clone with tests.</p><h3>DSA Round</h3><ol><li>Merge k sorted lists</li><li>Minimum window substring</li></ol><p>I got the offer after a week.</p></div></div></main>`),
    experiences: [{ role: 'Uber SDE 2 | Hyderabad | Offer', date: '', outcome: 'Selected', difficulty: '', location: '', rounds: ['Machine Coding Round', 'DSA Round'], questions: ['Build a splitwise clone with tests.', 'Merge k sorted lists', 'Minimum window substring'] }],
    questions: [['Build a splitwise clone with tests.', [], 'Machine Coding'], ['Merge k sorted lists', [], 'DSA'], ['Minimum window substring', [], 'DSA']],
    none: [/startup/i]
  },
  'Reddit 2': {
    url: 'https://old.reddit.com/r/Btechtards/comments/xyz/accenture_ase_experience/?sort=top', job: { reading: true },
    html: page('Accenture ASE experience : Btechtards', `<div id="siteTable"><div class="thing link" data-subreddit="Btechtards" data-score="5" data-comments-count="0"><div class="entry"><a class="title" href="/r/y">Accenture ASE experience</a><time datetime="2026-04-02T08:00:00+00:00">8 months ago</time>
      <div class="usertext-body"><p>Sharing for juniors.</p><p><strong>Round 1: Cognitive Assessment</strong></p><p>50 questions in 50 minutes.</p><p><strong>Round 2: Communication test</strong></p><p>Easy.</p><p><strong>Interview</strong></p><p>Q1. Tell me about yourself</p><p>Q2. What is an API?</p><p>Is anyone else waiting for results?</p></div></div></div></div>`),
    experiences: [{ role: 'Accenture ASE experience', date: '2026-04-02', outcome: '', difficulty: '', location: 'r/Btechtards', rounds: ['Round 1: Cognitive Assessment', 'Round 2: Communication test', 'Interview'], questions: ['Tell me about yourself', 'What is an API?'],
      url: 'https://www.reddit.com/r/Btechtards/comments/xyz/accenture_ase_experience/' }],
    questions: [['Tell me about yourself', [], 'Interview'], ['What is an API?', [], 'Interview']],
    none: [/waiting/i]
  },
  'Short questions among clutter': {
    url: 'https://www.geeksforgeeks.org/zoho-interview-experience-short/', job: { reading: true },
    html: page('Zoho Interview Experience - GeeksforGeeks', `<div class="layout right-sidebar"><main><article class="post comments-open"><h1>Zoho Interview Experience</h1><h2>Technical Round</h2>
      <ul><li>What is SQL?</li><li>Tell me about yourself</li><li>Why should we hire you?</li><li>What is OOP?</li><li>Explain polymorphism</li><li>Reverse a string</li><li>What are joins?</li><li>Where do you see yourself in 5 years?</li><li>Difference between array and linked list</li><li>Find the missing number in an array of 1 to n.</li><li>Print the Fibonacci series</li><li>What is your biggest weakness?</li><li>Are you willing to relocate?</li><li>Given an integer i, return the result of i squared.</li><li>Can you explain your project?</li><li>Swap two numbers without a third variable</li><li>What is REST?</li><li>Define normalization</li><li>Why do you want to join our company?</li></ul><div><a href="/a">Answer question</a></div><div><a href="/a">Helpful (3)</a></div><div><a href="/a">Share</a></div><div><a href="/a">Read more</a></div><div><a href="/a">View all answers</a></div><div><a href="/a">Join our free course today</a></div><div><a href="/a">Subscribe for more</a></div><div><a href="/a">Show more</a></div><div><a href="/a">Sign up to unlock</a></div><div><a href="/a">Follow us on Telegram</a></div><p>When I reached the office I was nervous.</p><p>Has anyone received the offer letter?</p><p>What should I prepare next?</p><p>Then the interviewer checked my resume.</p><p>We waited for two hours.</p></article><div class="sidebar"><p>What is trending today?</p></div></main></div>`),
    experiences: [{ role: 'Zoho Interview Experience', date: '', outcome: '', difficulty: '', location: '', rounds: ['Technical Round'], questions: ["What is SQL?", "Tell me about yourself", "Why should we hire you?", "What is OOP?", "Explain polymorphism", "Reverse a string", "What are joins?", "Where do you see yourself in 5 years?", "Difference between array and linked list", "Find the missing number in an array of 1 to n.", "Print the Fibonacci series", "What is your biggest weakness?", "Are you willing to relocate?", "Given an integer i, return the result of i squared.", "Can you explain your project?", "Swap two numbers without a third variable", "What is REST?", "Define normalization", "Why do you want to join our company?"] }],
    questions: [["What is SQL?", [], "Technical Round"], ["Tell me about yourself", [], "Technical Round"], ["Why should we hire you?", [], "Technical Round"], ["What is OOP?", [], "Technical Round"], ["Explain polymorphism", [], "Technical Round"], ["Reverse a string", [], "Technical Round"], ["What are joins?", [], "Technical Round"], ["Where do you see yourself in 5 years?", [], "Technical Round"], ["Difference between array and linked list", [], "Technical Round"], ["Find the missing number in an array of 1 to n.", [], "Technical Round"], ["Print the Fibonacci series", [], "Technical Round"], ["What is your biggest weakness?", [], "Technical Round"], ["Are you willing to relocate?", [], "Technical Round"], ["Given an integer i, return the result of i squared.", [], "Technical Round"], ["Can you explain your project?", [], "Technical Round"], ["Swap two numbers without a third variable", [], "Technical Round"], ["What is REST?", [], "Technical Round"], ["Define normalization", [], "Technical Round"], ["Why do you want to join our company?", [], "Technical Round"]],
    none: [/trending/i]
  }
};
