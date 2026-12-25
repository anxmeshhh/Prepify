"""How well searches and job descriptions are read, on made-up examples students would type or paste.
python tests/test_accuracy.py prints the score and every miss. Run as tests: python -m pytest tests"""
import os
import sys

import pytest

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'src'))

import jd  # noqa: E402
from query_parser import parse_query  # noqa: E402

# query, company, role, level, rounds
QUERIES = [
    ('tcs ninja interview questions', 'TCS', 'Ninja', None, []),
    ('tcs nqt 2026 questions', 'TCS', None, None, ['Online assessment']),
    ('infosys sp interview experience', 'Infosys', 'Specialist Programmer', None, []),
    ('infosis technical interview questions for freshers', 'Infosys', None, 'Fresher', ['Technical']),
    ('wipro elite nlth coding questions', 'Wipro', 'Elite', None, ['Coding']),
    ('cognizent genc interview', 'Cognizant', 'GenC', None, []),
    ('accenture ase vs aase', 'Accenture', 'Associate Software Engineer', None, []),
    ('capgemini exceller drive questions', 'Capgemini', None, None, []),
    ('capgimini interview', 'Capgemini', None, None, []),
    ('hcl tech get interview questions', 'HCL Technologies', None, None, []),
    ('techmahindra hr round', 'Tech Mahindra', None, None, ['HR']),
    ('ltimindtree graduate engineer trainee interview', 'LTIMindtree', 'Graduate Engineer Trainee', 'Fresher', []),
    ('l&t interview questions for civil engineer', 'L&T', 'Civil Engineer', None, []),
    ('amazon sde1 oa questions', 'Amazon', 'SDE1', None, ['Online assessment']),
    ('amazon sde intern interview', 'Amazon', 'SDE Intern', 'Intern', []),
    ('amzon leadership principles', 'Amazon', None, None, ['Behavioural']),
    ('microsoft swe 2 system design', 'Microsoft', 'SWE-2', None, ['System design']),
    ('google step internship interview', 'Google', 'STEP Intern', 'Intern', []),
    ('flipkart sde 1 machine coding round', 'Flipkart', 'SDE-1', None, ['Machine coding']),
    ('visa interview questions for software engineer', 'Visa', 'Software Engineer', None, []),
    ('target company interview experience', 'Target', None, None, []),
    ('oracle java developer interview', 'Oracle', 'Java Developer', None, []),
    ('oracle server technology interview', 'Oracle', None, None, []),
    ('intel hardware intern', 'Intel', 'Hardware Intern', 'Intern', []),
    ('cred backend intern interview', 'CRED', 'Backend Intern', 'Intern', []),
    ('cred backend interview questions', 'CRED', None, None, []),
    ('ola interview questions', 'Ola', None, None, []),
    ('citi bank analyst interview', 'Citi', 'Analyst', None, []),
    ('jp morgan code for good interview', 'JPMorgan Chase', None, None, []),
    ('jpmc sep interview questions', 'JPMorgan Chase', None, None, []),
    ('goldman sacks summer analyst', 'Goldman Sachs', 'Summer Analyst', None, []),
    ('morgan stanely technical analyst interview', 'Morgan Stanley', 'Technical Analyst', None, []),
    ('deloite analyst trainee interview', 'Deloitte', 'Analyst Trainee', None, []),
    ('ey gds associate consultant interview', 'EY', 'Associate Consultant', None, []),
    ('kpmg audit associate interview questions', 'KPMG', 'Audit Associate', None, []),
    ('pwc ac technology consultant', 'PwC', 'Technology Consultant', None, []),
    ('zs associates bta interview', 'ZS Associates', None, None, []),
    ('mu sigma apprentice leader interview', 'Mu Sigma', 'Apprentice Leader', None, []),
    ('fractal analytics data scientist interview', 'Fractal Analytics', 'Data Scientist', None, []),
    ('tiger analytics data engineer sql questions', 'Tiger Analytics', 'Data Engineer', None, []),
    ('servicenow associate software engineer', 'ServiceNow', 'Associate Software Engineer', None, []),
    ('zoho round 3 questions', 'Zoho', None, None, []),
    ('zoho developer interview for freshers chennai', 'Zoho', 'Developer', 'Fresher', []),
    ('freshworks sde interview', 'Freshworks', 'Software Development Engineer', None, []),
    ('fresher interview questions for persistent systems', 'Persistent Systems', None, 'Fresher', []),
    ('publicis sapient associate technology l1', 'Publicis Sapient', None, None, []),
    ('samsung r&d institute sde coding test', 'Samsung', 'Software Development Engineer', None, ['Online assessment']),
    ('reliance jio get interview', 'Reliance Jio', None, None, []),
    ('bajaj finserv interview questions', 'Bajaj Finserv', None, None, []),
    ('hdfc bank po interview questions', 'HDFC Bank', 'Probationary Officer', None, []),
    ('sbi po interview', 'SBI', 'Probationary Officer', None, []),
    ('what questions are asked in tcs digital interview', 'TCS', 'Digital', None, []),
    ('how to crack google interview', 'Google', None, None, []),
    ('razorpay frontend engineer 2 yoe interview', 'Razorpay', 'Frontend Engineer', 'Experienced', []),
    ('swiggy data analyst case study round', 'Swiggy', 'Data Analyst', None, ['Case study']),
    ('american express analyst guesstimate', 'American Express', 'Analyst', None, ['Case study']),
    ('ibm associate system engineer', 'IBM', 'Associate System Engineer', None, []),
    ('hp interview questions for support engineer', 'HP', 'Support Engineer', None, []),
    ('physics wallah business analyst interview', 'Physics Wallah', 'Business Analyst', None, []),
    ('phone pe sde interview', 'PhonePe', 'Software Development Engineer', None, []),
    ('metaverse startup sde interview', 'Metaverse Startup', 'Software Development Engineer', None, []),
    ('wipro po interview', 'Wipro', None, None, []),
    ('oracle sp interview questions', 'Oracle', None, None, []),
    ('ola s1 interview', 'Ola', None, None, []),
    ('wipro sp interview', 'Wipro', None, None, []),
    ('sql interview questions', None, None, None, []),
    ('data analyst interview questions', None, 'Data Analyst', None, []),
    ('hashedin by deloitte sde interview', 'Hashedin', 'Software Development Engineer', None, []),
]

# read wrongly today: a company named next to its better known owner ("tips by amazon" looks just the same)
KNOWN_MISSES = {'hashedin by deloitte sde interview'}


def query_misses(row):
    q, *want = row
    got = parse_query(q)
    low = lambda v: v.lower() if isinstance(v, str) else v  # noqa: E731
    return [f'{q!r}: {k} is {got[k]!r}, should be {w!r}' for k, w in zip(('company', 'role', 'level', 'rounds'), want) if low(got[k]) != low(w)]


# made-up job descriptions: text, what must be read (None: the JD doesn't say)
ABOUT = '\nAbout us\nWe build software used by thousands of businesses across India every day.\n'
JDS = [
    ('Role: Graduate Engineer Trainee\nEligibility: B.E/B.Tech (CSE, IT), 2026 batch, 60% or 6.5 CGPA throughout, no active backlogs\nCTC: 4.5 LPA\nLocation: Pune\nSkills: C++, SQL, data structures' + ABOUT,
     {'exp': (0, 1), 'salary': '4.5 LPA', 'cutoff': '60%', 'skills': {'C++', 'SQL', 'Data structures and algorithms'}, 'no_skills': set()}),
    ('Job Title: Java Developer\nWe need 3 to 5 years of experience in Java and Spring Boot. Salary: ₹12,00,000 - ₹18,00,000 per annum. 100% remote.' + ABOUT,
     {'exp': (3, 5), 'salary': '₹12,00,000 - ₹18,00,000 per annum', 'cutoff': None, 'skills': {'Java', 'Spring Boot'}, 'no_skills': {'JavaScript'}}),
    ('Data Analyst\nRequirements:\n- 0-2 years experience\n- Excel, SQL, Power BI\n- Python is a plus\nPackage: 6-8 LPA' + ABOUT,
     {'exp': (0, 2), 'salary': '6-8 LPA', 'cutoff': None, 'skills': {'Excel', 'SQL', 'Python'}, 'no_skills': set()}),
    ('Software Engineer Intern\nStipend: Rs. 40,000 per month for 6 months\nMust be good at React and JavaScript. Minimum 7.5 CGPA. Our product grew 40% last year.' + ABOUT,
     {'exp': None, 'salary': 'Rs. 40,000 per month', 'cutoff': '7.5 CGPA', 'skills': {'React', 'JavaScript'}, 'no_skills': {'Java'}}),
    ('Senior Backend Engineer\n5+ years building APIs in Go (Golang), PostgreSQL and Kafka. Improve latency by 30%. Our company is 10 years old.' + ABOUT,
     {'exp': (5, None), 'salary': None, 'cutoff': None, 'skills': {'Go', 'Relational databases'}, 'no_skills': set()}),
    ('Associate Consultant\nOur firm has 25 years of experience in consulting. Freshers can apply. Strong communication and Excel. 70% in 10th and 12th is mandatory.' + ABOUT,
     {'exp': (0, 1), 'salary': None, 'cutoff': '70%', 'skills': {'Excel'}, 'no_skills': set()}),
    ('QA Engineer\nMinimum 2 years of experience in Selenium and Java. CTC upto 9 LPA. Hyderabad, work from office.' + ABOUT,
     {'exp': (2, None), 'salary': '9 LPA', 'cutoff': None, 'skills': {'Java'}, 'no_skills': set()}),
    ('Backend Developer\nExperience: 1 - 3 yrs. You will travel 20% of the time. Skills: Node.js, MongoDB, REST APIs. Compensation: INR 8 - 12 LPA plus ESOPs' + ABOUT,
     {'exp': (1, 3), 'salary': 'INR 8 - 12 LPA', 'cutoff': None, 'skills': {'Node.js'}, 'no_skills': set()}),
]


def jd_misses(n):
    text, want = JDS[n]
    a = jd.analyze(text)
    names = {s['name'] for s in a['skills'] if s['level'] != 'expected'}
    exp = a['experience'] and (a['experience']['min'], a['experience']['max'])
    out = []
    if exp != want['exp']:
        out.append(f'JD {n}: experience is {exp!r}, should be {want["exp"]!r}')
    if (a['facts'].get('salary') or None) != want['salary']:
        out.append(f'JD {n}: salary is {a["facts"].get("salary")!r}, should be {want["salary"]!r}')
    cut = a['facts'].get('academic_cutoff')
    if (want['cutoff'] is None and cut) or (want['cutoff'] and want['cutoff'].lower() not in (cut or '').lower()):
        out.append(f'JD {n}: cut-off is {cut!r}, should have {want["cutoff"]!r}')
    if not want['skills'] <= names or want['no_skills'] & names:
        out.append(f'JD {n}: skills are {sorted(names)}, should have {sorted(want["skills"])} and not {sorted(want["no_skills"])}')
    return out


@pytest.mark.parametrize('row', QUERIES, ids=lambda r: r[0])
def test_search(row):
    if row[0] in KNOWN_MISSES:
        pytest.xfail('known miss')
    assert query_misses(row) == []


@pytest.mark.parametrize('n', range(len(JDS)))
def test_job_description(n):
    assert jd_misses(n) == []


def test_a_jd_pasted_as_one_long_line():
    one = ('Job Title: Backend Engineer. Company: Acme Labs Pvt. Ltd. We build payment tools for small shops across India. '
           'Key Responsibilities: Build REST APIs in Java. Work with Sr. Engineers on design. '
           'Requirements: 2+ years of experience in Java and SQL. Good communication. '
           'Nice to have: Kafka and Docker. Benefits: Health cover and meals.')
    a = jd.analyze(one)
    levels = {s['name']: s['level'] for s in a['skills']}
    assert a['title'] == 'Backend Engineer' and a['company'] == 'Acme Labs Pvt. Ltd'
    assert levels['Java'] == levels['SQL'] == 'required'
    assert levels['Messaging (Kafka, RabbitMQ)'] == levels['Docker'] == 'preferred'
    assert 'Work with Sr. Engineers on design.' in a['responsibilities']


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    misses = [m for row in QUERIES for m in query_misses(row)]
    whole = sum(not query_misses(row) for row in QUERIES)
    print(*misses, sep='\n')
    print(f'searches: {whole} of {len(QUERIES)} fully right, {4 * len(QUERIES) - len(misses)} of {4 * len(QUERIES)} values')
    misses = [m for n in range(len(JDS)) for m in jd_misses(n)]
    print(*misses, sep='\n')
    print(f'job descriptions: {4 * len(JDS) - len(misses)} of {4 * len(JDS)} values')
