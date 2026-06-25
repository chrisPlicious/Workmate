# Human Resource Management System (HRMS) Reference & Functional Specification
## Philippines Context

---

## Disclaimer

This document outlines HRMS functionality and Philippine statutory requirements as of **June 2026**. Statutory contribution rates, tax brackets, and leave entitlements are subject to change by their administering agencies:

- **SSS** (Social Security System)
- **PhilHealth** (Philippine Health Insurance Corporation)
- **Pag-IBIG/HDMF** (Home Development Mutual Fund)
- **BIR** (Bureau of Internal Revenue)
- **DOLE** (Department of Labor and Employment)

**Before implementing or updating any HRMS, verify all rates and legal requirements against the official websites and circulars of these agencies.** This document is provided for reference only and does not constitute legal or compliance advice.

---

## 1. Introduction: What is an HRMS?

A Human Resource Management System (HRMS) is an integrated software platform that manages the entire employee lifecycle — from recruitment through separation. In the Philippines, an HRMS automates routine HR operations while ensuring compliance with over 100 years of evolving Labor Code provisions and contemporary statutory requirements (contributions, taxes, leave entitlements, pay premiums).

This document serves two audiences:
1. **HRMS Builders & Specification Teams** — detailed functional and technical requirements, with emphasis on Philippine compliance
2. **HR Practitioners & Organizational Leaders** — a reference guide to statutory obligations and how an HRMS supports them

The document is organized by functional module, with a deep dive into Philippine-specific statutory payroll, leave systems, pay rules, and data privacy compliance.

---

## 2. Employee Lifecycle & Core HRMS Modules

### 2.1 The Employee Lifecycle

An HRMS typically covers:
- **Recruitment** → **Onboarding** → **Active Employment** (including performance, training, attendance, payroll) → **Separation/Offboarding** → **Records Archival**

### 2.2 Core Functional Modules

#### **Core HR / Employee Information Management (Employee Master / "201 File")**

The central repository of all employee data. In the Philippines, this is often referred to as the "201 file," a legal record of employment. The HRMS maintains:
- Personal information (name, date of birth, address, contact details)
- Government-mandated IDs (SSS number, PhilHealth ID, Pag-IBIG number, Tax Identification Number/TIN)
- Employment history (hire date, position, department, employment type)
- Salary structure (basic pay, allowances, deductions)
- Dependents and emergency contacts
- Scanned copies of legal/policy documents

All updates to employee records cascade automatically across payroll, benefits, leave, and reporting modules.

#### **Recruitment & Applicant Tracking System (ATS)**

Manages the hiring workflow:
- Job opening posting and requisition approval
- Candidate pipeline management (pipeline stages: applied, screened, interviewed, offered, hired)
- Interview scheduling, feedback, and offer letter generation
- Integration with hiring managers and HR approval workflows

#### **Onboarding**

Automated workflows for new hire integration:
- Document submission checklists (personal ID, birth certificate, educational credentials)
- Policy and handbook acknowledgement
- Government registration support (SSS, PhilHealth, Pag-IBIG enrollment, BIR TIN application)
- System access provisioning (email, networks, HRMS portal)
- Asset issuance (laptop, security badge, uniform)
- Training assignments (orientation, compliance, role-specific)

#### **Time & Attendance Management**

Real-time tracking of work hours and presence:
- Integration with biometric devices (fingerprint, RFID), mobile apps, web portals, and manual entry
- Shift scheduling and assignment (regular, rotating, flexible schedules; remote work)
- Attendance dashboards (team and individual) showing present, absent, late, undertime, overtime
- Automated flagging of irregularities (e.g., repeated tardiness, excessive absences)
- Data feeds into payroll (overtime calculation) and leave management (absence notifications)

#### **Leave Management**

Tracks statutory and company-granted leave:
- Configurable leave types (Service Incentive Leave, maternity, paternity, etc. — see Section 4 for Philippine statutory leaves)
- Real-time balance calculation (accrual, usage, carryover rules)
- Leave request workflow (employee submission → manager approval → HR confirmation)
- Annual visibility of who is absent and when
- Integration with payroll (paid leave credits; conversion to cash when applicable)
- Mandatory compliance with Philippine statutory leave entitlements and accrual rules

#### **Payroll Management**

The engine of HRMS financial operations — automates salary computation and disbursement:
- Gross pay calculation (basic salary + allowances)
- Statutory deduction calculations:
  - SSS employee contribution
  - PhilHealth employee contribution
  - Pag-IBIG employee contribution
  - BIR withholding tax on compensation
  - Other mandatory contributions (e.g., union dues, government pension)
- Voluntary deductions (loans, insurance, health spending accounts)
- Net pay (gross − all deductions)
- Payslip generation (employee-viewable, detailed, and compliant with BIR format)
- Payroll registers (month and year summary, headcount, aggregate gross, deductions, net)
- Bank file generation for automated fund transfer (ACH/bank integration)
- Separate reporting of employer contributions (SSS, PhilHealth, Pag-IBIG, EC insurance fee) for remittance
- Government file generation for compliance reporting (BIR alphalist, SSS R3, PhilHealth RF1, Pag-IBIG MCRF)
- 13th month pay automation (special computation, tax treatment)

#### **Benefits Administration**

Manages statutory and voluntary benefits:
- Enrollment workflows for voluntary benefits (HMO, life insurance, health spending accounts)
- Statutory benefits tracking (maternity/paternity/solo parent leave credits, service incentive leave accrual)
- Loan management (SSS salary loans, Pag-IBIG calamity/home loans) with deduction tracking
- Allowances management (meal, transportation, clothing/uniform, hazard, etc.)
- Benefit enrollment periods and life-event changes
- Integration with third-party benefit providers (insurance companies, HMO administrators)

#### **Performance Management**

Manages employee development and evaluation:
- Goal setting and alignment with organizational objectives
- Key Performance Indicator (KPI) definition and tracking
- Performance appraisal cycles (annual, semi-annual, or custom)
- 360-degree feedback collection and analysis
- Development plan creation and tracking
- Succession planning capabilities
- Rating scales, performance summaries, and manager comments

#### **Learning & Training Management (LMS)**

Develops workforce capability:
- Course catalog and curriculum management
- Training enrollment and registration
- Completion tracking and certification
- Compliance training (mandatory safety, data privacy, harassment prevention)
- Learning records and transcripts
- Integration with training vendors and external platforms

#### **Employee Self-Service (ESS) & Manager Self-Service (MSS)**

Reduces HR transactional load through employee-facing and manager-facing portals:

**Employee Self-Service features:**
- View payslips, tax certificates (BIR 2316), and contribution statements
- Request leave, overtime, or special absences
- Update personal information (address, phone, beneficiaries)
- View attendance and hours worked
- Access training records and certifications
- Manage benefit enrollments

**Manager Self-Service features:**
- Approve/reject leave requests in real time
- View team attendance, headcount, and organizational structure
- Access team performance data and appraisal summaries
- Review payroll data for their team
- Initiate and monitor requests (e.g., promotion, separation)

#### **Offboarding / Separation Management**

Ensures compliant and complete employee departure:
- Resignation/termination workflow (voluntary resignation, involuntary termination, retirement)
- Final pay computation (unpaid salary, unused leave conversion, service incentive leave, 13th month prorating, separation benefits)
- Clearance checklist (HR, finance, IT, facilities — asset return, system access revocation)
- Exit interview and feedback collection
- Generation of Certificate of Employment (COE), required by law for all separating employees
- Records archival and document retention compliance

#### **Reporting & Analytics**

Provides data-driven insights and compliance documentation:
- **Payroll reports:** Payroll registers, bank remittance details, SSS/PhilHealth/Pag-IBIG contribution summaries
- **Government compliance reports:** BIR alphalist, SSS R3, PhilHealth RF1, Pag-IBIG MCRF, BIR 2316 (annual), BIR 1601-C (monthly)
- **HR analytics:** Headcount trends, turnover/attrition, hiring pipeline, time-to-hire
- **Attendance analytics:** Tardiness patterns, absenteeism, leave utilization by type
- **Payroll analytics:** Total labor cost, cost per employee, salary distribution by department/level
- **Compliance dashboards:** Regulatory requirement checklists, upcoming statutory change alerts
- **Custom dashboards:** Configurable KPIs, drill-down capabilities, export to Excel/PDF

---

## 3. Philippine Statutory Compliance & Payroll

### 3.1 Overview

The Philippine HRMS must automatically compute and track four mandatory government contributions (SSS, PhilHealth, Pag-IBIG, and BIR withholding tax). These are non-negotiable legal obligations; failure to remit is a criminal offense. The HRMS payroll engine must be configured with:
- Contribution rate tables (updated annually as rates change)
- Applicable salary ceilings and floors
- Employer vs. employee share split
- Timing of remittance and filing deadlines
- Integration with BIR e-filing systems

---

### 3.2 SSS (Social Security System) — RA 11199

**Governing Law:** Social Security Act of 2018 (Republic Act No. 11199)

**Administrative Agency:** SSS (Social Security System) — www.sss.gov.ph

The SSS is the primary social insurance program in the Philippines, providing retirement, disability, death, sickness, and maternity benefits to private sector employees and the self-employed.

#### 3.2.1 Contribution Rates (2026)

| Contribution Component | Rate | Effective Date | Notes |
|---|---|---|---|
| **Total Employee + Employer** | **15%** of Monthly Salary Credit | 2026 (ongoing) | Final step of RA 11199 phase-in; unchanged from 2025 |
| **Employee Share** | 5% | 2026 | Deducted from gross pay |
| **Employer Share** | 10% | 2026 | Employer responsibility; not deducted from employee |
| **Employees' Compensation (EC) Insurance** | 10 (MSC <15,000); 30 (MSC ≥15,000) | 2026 | Separate fee; employer pays; protects against work-related injury |

#### 3.2.2 Monthly Salary Credit (MSC)

- **Floor:** ₱5,000 (minimum credited monthly salary)
- **Ceiling:** ₱35,000 (maximum credited monthly salary for regular employees)
- Any salary below ₱5,000 is credited as ₱5,000; any above ₱35,000 is capped at ₱35,000
- **Example:** An employee earning ₱45,000/month has MSC of ₱35,000 for SSS purposes

#### 3.2.3 Minimum & Maximum Monthly Contributions

| Scenario | Calculation | Amount |
|---|---|---|
| **Minimum** | 15% × ₱5,000 floor | ~₱750 |
| **Maximum** | 15% × ₱35,000 ceiling | ~₱5,250 |
| **EC Insurance (minimum)** | ₱10 (MSC below ₱15,000) | ₱10 |
| **EC Insurance (maximum)** | ₱30 (MSC ₱15,000+) | ₱30 |

#### 3.2.4 Special Categories

- **Self-employed & voluntary members:** Pay the full 15% themselves
- **Overseas Filipino Workers (OFW):** Minimum MSC is ₱8,000; ceiling remains ₱35,000
- **Mandatory Provident Fund (MPF) / WISP:** Employees with higher MSC may have a portion set aside in a private retirement fund; HRMS should note this generically and refer to SSS guidelines for current qualification thresholds

#### 3.2.5 HRMS Implementation Notes

- **Payroll:** SSS contribution is calculated on every payroll period (typically semi-monthly or monthly)
- **Employer remittance:** The employer's 10% share + EC fee are remitted separately (monthly or quarterly depending on company size); the HRMS must track and report this separately
- **R3 Report:** SSS Contribution Report (R3) filed quarterly; HRMS must generate employee-by-employee detail
- **Employer registration:** Each employer has an SSS employer account number (EN); all contributions are linked to this account

---

### 3.3 PhilHealth (Philippine Health Insurance Corporation) — RA 11223

**Governing Law:** Universal Health Care Act (Republic Act No. 11223)

**Administrative Agency:** PhilHealth (Philippine Health Insurance Corporation) — www.philhealth.gov.ph

PhilHealth provides health insurance coverage to all Filipinos, with mandatory enrollment for employees.

#### 3.3.1 Contribution Rates (2026)

| Contribution Component | Rate | Effective Date | Notes |
|---|---|---|---|
| **Total Employee + Employer** | **5%** of monthly basic salary | 2026 (final rate under RA 11223 schedule) | No increase scheduled for 2026 |
| **Employee Share** | 2.5% | 2026 | Deducted from gross pay |
| **Employer Share** | 2.5% | 2026 | Employer responsibility |

#### 3.3.2 Income Floor & Ceiling

- **Income floor:** ₱10,000/month (the minimum basis for contribution, even if actual salary is lower)
- **Income ceiling:** ₱100,000/month (the maximum basis; any salary above this is not further credited)

#### 3.3.3 Minimum & Maximum Monthly Contributions

| Scenario | Calculation | Amount |
|---|---|---|
| **Minimum** | 5% × ₱10,000 floor | ₱500 (₱250 employee / ₱250 employer) |
| **Maximum** | 5% × ₱100,000 ceiling | ₱5,000 (₱2,500 employee / ₱2,500 employer) |

#### 3.3.4 HRMS Implementation Notes

- **Payroll:** Computed on each payroll period based on the monthly basic salary (excluding allowances)
- **Employer remittance:** Monthly or quarterly (depending on employer size); HRMS must generate PhilHealth RF1 report (employer contribution register)
- **Coverage:** Once registered with PhilHealth, the employee and dependents are covered; the HRMS should track enrollment dates and dependent records
- **Pensioners & retirees:** May continue PhilHealth coverage at reduced or subsidized rates (handled separately from active employee payroll)

---

### 3.4 Pag-IBIG Fund (HDMF) — Home Development Mutual Fund

**Governing Law:** Home Development Mutual Fund Law (HDMF Circular No. 460, effective February 2024)

**Administrative Agency:** Pag-IBIG Fund (Home Development Mutual Fund) — www.pagibigfund.org.ph

Pag-IBIG (Pag-Ibigahan ang Ating Industriya sa Gawang Malinis at Kumikita) is a mandatory savings program for home-financing purposes.

#### 3.4.1 Contribution Rates (2026)

| Contribution Component | Rate | Effective Date | Notes |
|---|---|---|---|
| **Employees earning >₱1,500/month** | **2%** employee + **2%** employer | 2024 onward (continuing through 2026) | Standard rate; total 4% |
| **Employees earning ≤₱1,500/month** | **1%** employee + **2%** employer | 2024 onward | Reduced employee rate for lower-wage workers |
| **Fund Salary Ceiling** | ₱10,000/month | February 2024 onward (continuing through 2026) | Raised from ₱5,000; maximum monthly compensation basis |

#### 3.4.2 Maximum Monthly Contributions

| Scenario | Calculation | Amount |
|---|---|---|
| **Standard (>₱1,500)** | 2% × ₱10,000 ceiling | ₱200 employee / ₱200 employer |
| **Minimum wage (<₱1,500)** | 1% × monthly salary + 2% employer | Varies (₱15–₱200 employee, depending on salary) |

#### 3.4.3 Special Features

- **Calamity loans:** Members may borrow against their Pag-IBIG balance in times of natural disaster or financial hardship
- **Housing loans:** Members with sufficient balance may apply for home financing at favorable rates
- **Lump-sum withdrawal:** Upon separation or retirement (full details in Pag-IBIG member handbook)

#### 3.4.4 HRMS Implementation Notes

- **Payroll:** Computed on each payroll period; the HRMS must distinguish between employees earning above and below ₱1,500/month (even though this is rare in formal employment)
- **Employer remittance:** Monthly; HRMS must generate Pag-IBIG Monthly Consolidated Remittance Form (MCRF) listing employee details and contributions
- **Member account number:** Each employee has a unique 9-digit Pag-IBIG number; HRMS should validate and maintain this in the employee master file

---

### 3.5 BIR Withholding Tax on Compensation — TRAIN Law (RA 10963)

**Governing Law:** Tax Reform for Acceleration and Inclusion (TRAIN) Law (Republic Act No. 10963)

**Administrative Agency:** BIR (Bureau of Internal Revenue) — www.bir.gov.ph

BIR withholding tax on compensation is a progressive income tax deducted from employee salary.

#### 3.5.1 Tax Brackets & Rates (2026 — TRAIN Phase 2)

The following brackets took effect 1 January 2023 and remain unchanged through 2026.

| Annual Compensation | Tax Rate | Calculation |
|---|---|---|
| 0 – 250,000 | 0% (tax-exempt) | No tax due |
| 250,001 – 400,000 | 15% | 15% × (amount exceeding 250,000) |
| 400,001 – 800,000 | 20% (marginal) | 22,500 + 20% × (amount exceeding 400,000) |
| 800,001 – 2,000,000 | 25% (marginal) | 102,500 + 25% × (amount exceeding 800,000) |
| 2,000,001 – 8,000,000 | 30% (marginal) | 402,500 + 30% × (amount exceeding 2,000,000) |
| Over 8,000,000 | 35% (marginal) | 2,202,500 + 35% × (amount exceeding 8,000,000) |

#### 3.5.2 Monthly Tax-Exempt Threshold

- **Monthly equivalent:** ₱250,000 ÷ 12 = **₱20,833/month**
- Employees earning ₱20,833/month or less (assuming consistent monthly income) are generally exempt from withholding
- Employees earning above this threshold must have tax withheld

#### 3.5.3 Taxable Compensation Calculation

**Net taxable compensation** = Gross pay − (employee SSS + employee PhilHealth + employee Pag-IBIG)

The withholding is then calculated on this net taxable figure using the annual brackets above, and typically annualized (or adjusted) and divided by 12 for monthly withholding.

**HRMS Logic:**
1. Compute gross pay (basic salary + allowances + overtime + premiums, etc.)
2. Subtract employee SSS, PhilHealth, Pag-IBIG
3. This remainder is taxable compensation
4. Apply the BIR table (annualized or using BIR-approved withholding schedules) to compute tax
5. Withhold the amount from the paycheck

#### 3.5.4 Tax-Exempt Benefits & Adjustments

Certain benefits are tax-exempt (e.g., 13th month pay up to ₱90,000/year, statutory leave benefits, family planning benefits) and are excluded from taxable compensation. The HRMS should support configurable tax exemption rules to handle these.

#### 3.5.5 HRMS Implementation Notes

- **Tax computation:** May be done per payroll period (simplified) or annually with adjustment; the HRMS should use BIR-approved withholding tables/schedules
- **BIR 2316:** Annual Certificate of Compensation Income Tax Withheld issued to each employee by year-end; HRMS must generate this
- **BIR 1601-C:** Monthly remittance form filed by employer; HRMS must generate detailed employee listing and aggregate tax withheld
- **Alphalist:** Annual list of all employees and their compensation/withholding filed with BIR; HRMS must create this
- **Filing deadlines:** 2316 by 31 January; 1601-C by 15th of following month; alphalist by 15 April for prior year
- **Different rates for per diem/allowances:** Some allowances may qualify as non-taxable per diem (≤50% of basic salary); HRMS should support this distinction

---

### 3.6 13th Month Pay (PD 851)

**Governing Law:** Presidential Decree No. 851 (Additional Compensation Law)

**Mandate:** All rank-and-file employees are entitled to one additional month's pay annually, computed as 1/12 of all basic salaries earned during the calendar year.

#### 3.6.1 Key Requirements

| Requirement | Detail |
|---|---|
| **Eligibility** | All rank-and-file employees (non-managerial) who have worked for at least 1 month during the calendar year |
| **Computation** | 1/12 × total basic salary earned in Jan–Dec (for a full year: basic monthly salary × 12 ÷ 12 = one basic salary) |
| **Payment deadline** | On or before **24 December** each year |
| **What's excluded from "basic salary"** | Allowances, overtime pay, premium pay, night shift differential, holiday pay, bonus, cash equivalent of unused leave, COLA |
| **Separation adjustments** | If employee separates before year-end, 13th month is prorated (13th month = basic salary × months worked ÷ 12) |

#### 3.6.2 Tax Treatment

- **Tax-exempt portion:** Up to **₱90,000/year** is tax-exempt
- **Taxable excess:** Any 13th month pay above ₱90,000 is subject to BIR withholding
- **Reporting:** Included in BIR 2316 as "13th month pay" with tax-exempt amount annotated

#### 3.6.3 HRMS Implementation Notes

- **Accrual:** HRMS should accrue 13th month pay monthly (1/12 per month) for financial reporting and separation calculations
- **Payment:** Separate payroll run in December for 13th month; or combined with regular payroll
- **Separation adjustments:** If an employee separates mid-year, final 13th month is computed as prorated (months worked ÷ 12)
- **Verification:** HRMS should flag discrepancies (e.g., if employee has not been paid a 13th month from prior years)

---

## 4. Philippine Leave Systems

The Philippines has one universal statutory leave entitlement (Service Incentive Leave under the Labor Code) and multiple special/conditional statutory leaves tied to specific life events or demographics. Many employers grant additional vacation and sick leave as voluntary benefits.

The HRMS must be configured to:
- Track all statutory leave accruals and entitlements
- Enforce eligibility criteria (e.g., "solo parent ID required for Solo Parent Leave")
- Calculate carryover/conversion to cash per law
- Integrate with payroll (paid leave payments, conversion, tax treatment)

### 4.1 Summary Table: Philippine Statutory Leave Entitlements

| Leave Type | Days | Eligibility | Paid/Unpaid | Governing Law | Notes |
|---|---|---|---|---|---|
| **Service Incentive Leave (SIL)** | 5 days/year | After 1 year of continuous service | Paid | Labor Code (PD 442) | Only general statutory paid leave; convertible to cash if unused |
| **Maternity Leave (Live Birth)** | 105 days | All mothers; regardless of delivery mode | Paid | RA 11210 | +15 days if solo parent (120 total); +30 unpaid optional |
| **Maternity Leave (Miscarriage)** | 60 days | All mothers; emergency termination of pregnancy | Paid | RA 11210 | Supported by medical certificate |
| **Paternity Leave** | 7 days × 4 deliveries | Married male employees for legitimate spouse | Paid | RA 8187 | Limited to first 4 children; may extend via mother's leave transfer (RA 11210) |
| **Solo Parent Leave** | 7 days/year | Solo parents (ID from DSWD) with 1+ year service | Paid | RA 8972 (as amended by RA 11861) | Non-cumulative; requires Solo Parent ID proof |
| **Special Leave for Women (Gynecological)** | Up to 60 days | Women following gynecological surgery | Paid | RA 9710 (Magna Carta of Women) | Requires 6-month service in last 12 months; non-cumulative; not convertible to cash |
| **VAWC Leave (Violence Against Women)** | Up to 10 days | Women victims of violence; extendible | Paid | RA 9262 | In addition to other paid leave entitlements |
| **Bereavement Leave** | Varies (typically 3–5 days per company policy) | All employees | Paid | Not mandated by law; company discretionary | Common benefit; days vary by relationship to deceased |
| **Vacation Leave** | Not statutorily mandated | All employees (company discretionary) | Paid | Company policy | Common benefit; typically 5–15 days/year; details set by employer |
| **Sick Leave** | Not statutorily mandated | All employees (company discretionary) | Paid | Company policy | Common benefit; often integrated with health/wellness programs |

---

### 4.2 Detailed Descriptions

#### **Service Incentive Leave (SIL) — Labor Code (PD 442)**

The only universal statutory paid leave under the Labor Code applicable to all employees after 1 year of service.

**Key provisions:**
- **Entitlement:** 5 days of paid leave per calendar year, credited annually on the employee's service anniversary (or on January 1, depending on company policy)
- **Eligibility:** After 1 year of continuous service
- **Continuous service:** Unbroken employment; approved absences (e.g., approved leave, maternity) do NOT break continuity
- **Use-it-or-lose-it:** If not used within the calendar year, the employee **may** receive cash equivalent (₱ = 5 days × daily rate) if company policy allows; conversion is optional, not mandatory
- **Separation:** Upon resignation or termination, unused SIL is paid in cash as part of the final paycheck (daily rate = basic monthly salary ÷ 22 working days, or per company policy)

**HRMS considerations:**
- Accrue 5 days on anniversary or at year-start
- Track usage and remaining balance
- Enforce the 1-year eligibility requirement
- Compute cash equivalent if converted (daily rate × days)
- Include in final settlement upon separation

---

#### **Expanded Maternity Leave — RA 11210**

The most generous maternity benefit in Southeast Asia; provides substantial paid leave for childbirth and pregnancy-related conditions.

**For live childbirth:**
- **Basic entitlement:** 105 days of paid leave (approximately 15 weeks)
- **Additional for solo parents:** +15 days (total 120 days) if the mother is a registered solo parent with a valid DSWD Solo Parent ID
- **Optional extension:** Up to 30 additional days without pay (at employer discretion)
- **Delivery mode irrelevant:** Full 105 days for any delivery (vaginal, cesarean, assisted); no differentiation
- **Transferable portion:** Up to 7 days may be transferred to the child's father or a designated alternate caregiver (e.g., grandmother)

**For miscarriage or emergency termination:**
- **Entitlement:** 60 days of paid leave
- **Medical requirement:** Supported by a medical certificate from the attending physician

**General eligibility & rights:**
- **Applies to:** All mothers, regardless of employment status (regular, casual, contractual, part-time)
- **No waiting period:** Entitled even on the first pregnancy
- **Job protection:** Cannot be terminated or suspended solely on account of pregnancy, childbirth, or maternity benefit claims
- **Benefits continuation:** Health insurance (PhilHealth) and other benefits continue during maternity leave

**HRMS considerations:**
- Allow configuration of 105 days (or 120 if solo parent) as a maternity leave type
- Require documentation (medical certificate for miscarriage; Solo Parent ID for +15 day bonus)
- Support the 7-day transfer mechanism (deduct from mother's leave, add to father's or alternate caregiver)
- Integrate with payroll to ensure maternity leave is paid at regular daily rate
- Protect against termination during maternity period in workflow/alerts

---

#### **Paternity Leave — RA 8187**

Provides married male employees a brief paid leave for child births.

**Entitlements:**
- **Duration:** 7 days of paid leave
- **Frequency:** Limited to the first **4 legitimate children** of the married couple
- **Eligibility:** Married male employees; applies only to children born to the employee's legitimate spouse
- **Common extension:** The mother may transfer up to 7 days of her maternity leave (under RA 11210) to the father, extending his leave to 14 days

**HRMS considerations:**
- Track number of children for whom paternity leave has been claimed (limit: 4)
- Require supporting documentation (birth certificate or hospital birth report)
- Allow transfer of leave from mother to father via the leave request system
- Enforce the marriage and legitimacy requirement (per company HR policy/verification)
- Integrate with payroll to ensure paternity leave is paid

---

#### **Solo Parent Leave — RA 8972 (as amended by RA 11861)**

Supports single parents who are the sole source of income or childcare for dependent children.

**Entitlements:**
- **Duration:** 7 working days per calendar year
- **Paid:** Yes, at regular daily wage
- **Frequency:** Annual (non-cumulative; unused days do not carry over to the next year)
- **Eligibility requirements:**
  1. Must be a registered solo parent (holding a valid **DSWD Solo Parent ID**)
  2. At least 1 year of service with the employer
  3. Dependent child(ren) under 18 years old (or older if PWD or PWD-dependent)
- **Purpose:** The law allows use for child-related concerns (schooling, medical, legal, etc.), though not restrictively defined

**HRMS considerations:**
- Require DSWD Solo Parent ID as proof; validate annually for renewal
- Accrue 7 days per calendar year (non-cumulative, so unused days lapse)
- Verify 1-year service requirement
- Allow request submission with optional reason field
- Integrate with payroll for paid leave calculation

---

#### **Special Leave for Women (Gynecological Leave) — RA 9710 (Magna Carta of Women)**

Provides female employees paid leave for recovery from gynecological surgery.

**Entitlements:**
- **Duration:** Up to 2 calendar months (approximately 60 days) of paid leave
- **Reason:** Medical treatment for any gynecological disorder (e.g., hysterectomy, ovarian cysts, fibroid removal, endometriosis treatment)
- **Eligibility:** At least 6 months of aggregate service in the **last 12 months** (need not be continuous)
- **Restrictions:** Non-cumulative (does not carry over or accumulate year to year) and **non-convertible to cash** (must be used as leave; cannot be paid out if unused)

**HRMS considerations:**
- Require medical certificate detailing gynecological diagnosis and treatment
- Enforce the 6-month service requirement (lookback of 12 months, aggregate)
- Do NOT allow leave to be carried over or cashed out
- Flag unused balance at year-end for potential lapse
- Integrate with payroll to ensure paid leave at regular daily rate

---

#### **VAWC Leave (Violence Against Women & Children) — RA 9262**

Protects women (and children) who are victims of domestic violence, sexual abuse, or harassment.

**Entitlements:**
- **Duration:** Up to 10 days of paid leave (extendible at employer discretion or per company policy)
- **Additional to other leaves:** This leave is **in addition to** all other paid leave entitlements (not a substitute)
- **Who qualifies:** Women (and children) who are victims of violence against women and their children as defined in RA 9262
- **Examples of qualifying situations:**
  - Domestic violence (physical, psychological, economic abuse)
  - Sexual abuse or harassment (workplace, intimate partner, etc.)
  - Child abuse or exploitation
  - Trafficking for purposes of exploitation

**HRMS considerations:**
- Allow 10 days as a separate, special leave type
- Support extensibility (manager/HR can approve additional days if needed)
- Ensure confidentiality; may require secure documentation
- Integrate with payroll for paid leave computation
- May coordinate with employee assistance programs (EAP) or counseling referrals

---

#### **Company-Granted Voluntary Leave (Bereavement, Vacation, Sick Leave)**

While not legally mandated, these are standard benefits in most Philippine employers.

**Bereavement leave** (typically 3–5 days per policy):
- Allowed when an employee experiences the death of an immediate family member (spouse, child, parent, sibling)
- Paid; days set by company policy
- Requires death certificate or obituary as proof

**Vacation leave** (typically 5–15 days/year per policy):
- Annual discretionary paid leave for rest and recreation
- Accrued monthly or credited annually
- Unused balance often carries over to the next year (up to a company-set maximum, e.g., 5 days carryover)
- Convertible to cash upon separation

**Sick leave** (typically 5–10 days/year per policy):
- Used for employee's own illness or medical appointments
- Paid; may require medical certificate for extended absences
- Often does not carry over (use-it-or-lose-it) or carries with caps
- Not always convertible to cash (depends on company policy)

**HRMS considerations:**
- Allow HR to configure these leave types with their own rules (accrual rate, carryover limits, conversion policy)
- Many employers tie these to employee handbooks and collective bargaining agreements (if unionized)
- Support flex policies (e.g., "5 days vacation + 5 days sick combined into 10 'personal days'")

---

### 4.3 Leave Accrual & Payroll Integration

The HRMS must:

1. **Accrue leave on schedule:** SIL on anniversary or Jan 1; statutory leaves on specified dates or when conditions are met
2. **Enforce eligibility:** Require supporting documents (medical cert, DSWD ID, etc.) before approving certain leave types
3. **Track usage:** Deduct from balance upon approval; show remaining balance to employee
4. **Calculate paid leave payments:** Gross pay for each day of paid leave = basic monthly salary ÷ 22 working days (or per company policy/CBA)
5. **Compute separations:** Unused paid leave is converted to cash and included in final paycheck (except non-convertible leaves like gynecological leave)
6. **Tax treatment:** Most leave benefits are tax-exempt; the HRMS should exclude paid leave amounts from taxable compensation (or per BIR ruling)

---

## 5. Pay Rules & Premiums

The Labor Code mandates additional compensation ("premium pay") for work outside normal hours or on non-working days. These are computed automatically based on time and attendance data.

### 5.1 Summary Table: Labor Code Pay Premiums

| Scenario | Premium | Basis | Calculation | Examples & Notes |
|---|---|---|---|---|
| **Ordinary Day Overtime** | +25% | Hourly rate for work beyond 8 hours | Hourly rate × 1.25 × overtime hours | Worked 10 hours; last 2 hours earned at 125% |
| **Rest Day / Special Non-Working Day Worked** | +30% (additional) | Daily rate | Daily rate × 1.30 for full day | If worked on Saturday (not a regular business day for the employee), paid 130% of daily rate |
| **Rest Day / Special Day Overtime** | +30% on top of base overtime | Hourly rate for overtime on rest day | Hourly rate × 1.25 × 1.30 × overtime hours | Worked 10 hours on a rest day; overtime portion paid at 162.5% |
| **Night Shift Differential (NSD)** | +10% | Hourly rate | Hourly rate × 1.10 for hours 10 PM – 6 AM | Work between 10:00 PM and 6:00 AM; add 10% to hourly rate |
| **Regular Holiday (Not Worked)** | 100% (full day pay) | Daily rate | Daily rate × 1.00 | No work required; employee is paid a full day; applies to all employees (entitled to "no work, with pay") |
| **Regular Holiday (Worked)** | +100% (additional; 200% total) | Daily rate | Daily rate × 2.00 for first 8 hours | Worked on Jan 1 (New Year); first 8 hours paid at 200%; overtime (if any) adds another 25% |
| **Regular Holiday + Rest Day (Worked)** | +160% (additional; 260% total) | Daily rate | Daily rate × 2.60 for full day | Worked on Jan 1 (holiday) which is also employee's rest day; paid 260% for the day |
| **Special Non-Working Day Overtime** | +25% or +30% | Depends on whether worked with or without the base day | Computed per scenario above | Distinguished from regular holiday premiums |
| **Minimum Wage (Regional)** | Varies by region | Daily/hourly threshold | Set by RTWPB; enforced by DOLE | HRMS must support region-based minimum wage configuration; updated annually by RTWPB |

---

### 5.2 Detailed Explanations

#### **Ordinary Day Overtime (+25%)**

When an employee works **more than 8 hours on a regular working day**, the excess is paid at **125% of the hourly rate**.

**Example:**
- Hourly rate: ₱250
- Worked: 10 hours
- Compensation: (8 hours × ₱250) + (2 hours × ₱250 × 1.25) = ₱2,000 + ₱625 = ₱2,625

**HRMS logic:**
- Flag any day with >8 hours of work
- Calculate overtime hours (hours worked − 8)
- Apply 1.25 multiplier to hourly rate for overtime portion

---

#### **Rest Day / Special Non-Working Day Worked (+30%)**

When an employee works on a **designated rest day or special non-working day** (e.g., Saturday if not a regular business day), the full day is paid at **130% of the daily rate**.

**Example:**
- Daily rate: ₱2,000
- Worked a full day on a rest day
- Compensation: ₱2,000 × 1.30 = ₱2,600

**Distinction:**
- A **rest day** is typically the employee's weekly off-day (e.g., Saturday or Sunday for a Mon–Fri employee)
- A **special non-working day** is a non-holiday closure declared by the company (e.g., company anniversary)
- A **regular holiday** is a national/religious holiday (Jan 1, April 9, June 12, etc.)

**HRMS logic:**
- Identify whether the date is a rest day or special non-working day
- If employee worked: compute pay at 130% of daily rate
- This is separate from holiday pay (see below)

---

#### **Rest Day / Special Day Overtime (Combination Premium)**

If an employee works **overtime on a rest day or special non-working day**, the overtime portion gets **both** premiums stacked:

**Base premium (rest day):** 1.30 × hourly rate  
**Overtime premium:** 1.25 × hourly rate  
**Combined:** 1.30 × 1.25 = 1.625 (162.5%)

However, the precise calculation varies by interpretation; some HRMS systems compute it as:
- First 8 hours on rest day: 130% of daily rate
- Overtime (hours 9+): 125% of overtime rate (itself at 130%) = 162.5%

**HRMS logic:** Consult the company's CBA or HR policy for the exact stacking methodology; implement consistently.

---

#### **Night Shift Differential (+10%)**

Work performed between **10:00 PM and 6:00 AM** is paid at **110% of the hourly rate**.

**Example:**
- Hourly rate: ₱250
- Worked 8 hours (10 PM – 6 AM)
- Compensation: 8 hours × ₱250 × 1.10 = ₱2,200

**Combinations:**
- Night shift + ordinary overtime: 1.10 × 1.25 = 1.375 (137.5%)
- Night shift + rest day: 1.10 × 1.30 = 1.43 (143%)
- Night shift + rest day + overtime: multiple combinations possible

**HRMS logic:**
- Track shift hours (biometric data or manual entry)
- Identify hours within 10 PM – 6 AM window
- Apply 1.10 multiplier to these hours
- Stack with other premiums (overtime, rest day) as applicable

---

#### **Regular Holiday Not Worked (100% — "No Work, With Pay")**

All employees are entitled to **one day's pay** on a **regular holiday**, **regardless of whether they worked or not**. This is a statutory right.

**Regular holidays in the Philippines include:** New Year's Day (Jan 1), Maundy Thursday, Good Friday, Black Saturday (optional), Araw ng Kagitingan (April 9), Labor Day (May 1), Independence Day (June 12), Feast of the Assumption (Aug 15), National Heroes Day (last Monday of Aug), All Saints' Day (Nov 1), Feast of the Immaculate Conception (Dec 8), Christmas Day (Dec 25), Rizal Day (Dec 30), New Year's Eve (Dec 31, if declared), and others (some years have special holidays declared by executive order).

**HRMS logic:**
- Maintain a calendar of regular holidays (annual update required)
- On each regular holiday not worked: apply 100% daily rate to the employee's gross pay
- If the employee worked on a regular holiday: apply 200% (see below)

---

#### **Regular Holiday Worked (200%)**

If an employee **works on a regular holiday**, the first 8 hours (or the full shift) are paid at **200% of the daily rate**. Any overtime beyond that adds the overtime premium.

**Example:**
- Daily rate: ₱2,000
- Worked 10 hours on Jan 1 (New Year)
- Compensation: (8 hours × ₱2,000 ÷ 8) × 2.00 + (2 hours × ₱250 × 1.25) = ₱4,000 + ₱625 = ₱4,625

**HRMS logic:**
- Flag regular holidays in the system
- If employee worked on a regular holiday: multiply regular day rate by 2.00
- Overtime hours on top (beyond 8) get the normal +25% premium applied to the hourly rate

---

#### **Regular Holiday + Rest Day (260%)**

If an employee works on a day that is **both a regular holiday and their designated rest day**, the premium is **260% of the daily rate** for the entire day.

**Example:**
- Daily rate: ₱2,000
- Worked full day on Jan 1 (holiday) which is also employee's Saturday (rest day)
- Compensation: ₱2,000 × 2.60 = ₱5,200

**Computation logic:**
- Base rate: 1.00
- Holiday premium: +1.00 (200% total)
- Rest day premium: +0.30
- Combined: 100% + 100% + 60% = 260%

**HRMS logic:**
- Check if the date is both a regular holiday AND the employee's rest day
- Apply 2.60 multiplier to daily rate
- Any overtime (if worked >8 hours) adds further premium

---

#### **Minimum Wage (Regional Basis)**

The Philippines does not have a single national minimum wage. Instead, the **Regional Tripartite Wages and Productivity Boards (RTWPB)** in each region set regional daily and hourly minimum wage rates.

**Illustrative figures only — NOT authoritative. Regional minimum wage rates change frequently via RTWPB wage orders and MUST be verified against the latest DOLE/RTWPB issuance before use:**
- Metro Manila: ₱610–₱645/day (varies by employment sector)
- Cebu: ₱570–₱600/day
- Davao: ₱560–₱590/day
- (Other regions have their own rates)

**HRMS requirements:**
- Maintain a configurable **region-to-minimum-wage mapping** table
- Assign each employee to their work region (or allow regional rates per company policy)
- Validate payroll: ensure no employee is paid below their applicable regional minimum wage
- Flag violations (underpayment) in payroll review
- Update rates annually (typically effective May 1 or as RTWPB announces)

---

### 5.3 Pay Premium Computation Logic

A robust HRMS payroll engine must:

1. **Integrate time & attendance data:** Receive daily hour logs from biometric devices or manual entry
2. **Classify each day:** Regular working day, rest day, special non-working day, regular holiday, etc.
3. **Classify each hour:** Regular (6 AM – 10 PM), night shift (10 PM – 6 AM), overtime (beyond 8 hrs), etc.
4. **Apply premiums in sequence:**
   - Base hourly rate × quantity of hours × applicable multipliers
   - Example: Night shift overtime on rest day = hourly rate × 1.10 (NSD) × 1.25 (OT) × 1.30 (rest day) [if stacking allowed]
5. **Sum daily compensation:** All hours and premiums for the day
6. **Validate against minimums:** Ensure daily or hourly compensation meets the minimum wage threshold
7. **Feed to payroll:** Use computed daily compensation in gross pay calculation for the payroll period

---

## 6. Data Privacy & Security (RA 10173)

### 6.1 Overview

The **Data Privacy Act of 2012 (Republic Act No. 10173)** is the Philippine law governing the processing of personal information. An HRMS processes vast quantities of personal and sensitive personal information (names, addresses, SSS numbers, salary data, health information, etc.), making RA 10173 compliance mandatory.

**Administering Agency:** National Privacy Commission (NPC) — www.privacy.gov.ph

---

### 6.2 Scope of Compliance

**Personal Information** includes any information about a natural person which, alone or in combination with other data, could identify that person. In the HRMS context, this includes:
- Names, addresses, contact details
- Government IDs (SSS, PhilHealth, Pag-IBIG, TIN)
- Salary and compensation data
- Performance appraisals and evaluation records
- Leave records and health-related absences
- Attendance and biometric data
- Dependent and beneficiary information

**Sensitive Personal Information** includes data revealing:
- Health status, medical history
- Race, ethnicity, sexual orientation, gender identity
- Political or religious beliefs
- Biometric data (fingerprints, iris scans)
- Genetic data

The HRMS typically handles both personal and sensitive personal information.

---

### 6.3 Key Compliance Requirements

#### **1. Lawful Basis for Processing**

The organization must have a legal basis to process personal information. For an HRMS, lawful bases typically include:
- **Consent:** Explicit, informed consent from the employee (e.g., upon hiring, via policy acknowledgement)
- **Legal obligation:** Processing is necessary to comply with labor laws, tax laws, etc. (e.g., SSS contribution reporting, BIR filing)
- **Employment contract:** Processing is necessary to perform the employment relationship
- **Vital interests:** Protecting the health or safety of the employee or others

The HRMS should document which data points are collected under which basis.

#### **2. Data Minimization & Purpose Limitation**

The HRMS should:
- Collect only personal information that is necessary for specified, explicit, and legitimate purposes (HR management, payroll, benefits, statutory compliance)
- Not use the information for secondary purposes incompatible with the original purpose without fresh consent
- Avoid collecting sensitive information unless absolutely necessary (e.g., health data only if needed for benefits administration or leave approvals)

#### **3. Security & Confidentiality**

The HRMS must implement:
- **Encryption:** Personal data at rest (in the database) and in transit (over networks) should be encrypted using industry-standard protocols (TLS 1.2+, AES-256, etc.)
- **Access controls:** Role-based access (RBAC); only HR staff, payroll administrators, and relevant managers should access employee data; fine-grained permissions (e.g., HR can see everything; managers see only their team; employees see their own data)
- **Authentication:** Multi-factor authentication (MFA) for admin accounts; strong password policies
- **Audit logging:** Every access to sensitive data should be logged (who accessed, what data, when, from where); audit logs retained per company policy
- **Data isolation:** Separate databases or schemas for HR, payroll, and sensitive benefits data if feasible
- **Regular security testing:** Penetration tests, vulnerability scans, and security audits

#### **4. Data Retention & Deletion**

- **Retention period:** Personal information should be retained only as long as necessary for the specified purpose. For HRMS data:
  - Active employee records: kept during employment + typically 3–5 years post-separation (per labor law documentation requirements)
  - Payroll and tax records: kept per BIR requirement (usually 5–7 years)
  - Biometric data: deleted upon separation (or per company policy, typically 1 year after)
- **Secure deletion:** When deletion is due, data should be securely wiped (not just "soft-deleted" in the database)
- **Archival:** Old records may be archived offline/encrypted if retained for compliance purposes

#### **5. Data Subject Rights**

The HRMS should support mechanisms for employees to exercise their rights under RA 10173:

- **Right to Access:** Employees can request a copy of their personal information held in the HRMS (common: payroll access via ESS)
- **Right to Correction:** Employees can request correction of inaccurate data (e.g., wrong contact information; ESS updates)
- **Right to Erasure ("Right to be Forgotten"):** Employees can request deletion of personal data (exceptions: when retention is required by law; e.g., payroll records for tax compliance)
- **Right to Restrict Processing:** Employees can request suspension of processing for certain purposes (e.g., opt-out of optional data collection)
- **Right to Data Portability:** Employees can request their data in machine-readable format (e.g., CSV export of their personal record)
- **Right to Object:** Employees can object to certain processing (e.g., marketing use of email address)

The HRMS should have workflows to manage these requests (e.g., "request data export," "request correction").

#### **6. Consent & Transparency**

- **Privacy policy:** The organization should have a clear, written privacy policy explaining what personal data is collected, how it is used, who it is shared with, and the employee's rights. This should be provided to employees (typically during onboarding and available in the employee handbook).
- **Consent forms:** For processing of sensitive personal information or non-obvious secondary uses, explicit consent should be obtained and retained (e.g., "I consent to my biometric data being processed for time & attendance," "I consent to health data being shared with the HMO provider").
- **Transparency:** The HRMS interface should allow employees to see what data is held about them (via ESS) and how it is used.

#### **7. Data Protection Officer (DPO)**

Organizations that process large volumes of personal information or engage in systematic monitoring are encouraged (and large organizations are required) to appoint a **Data Protection Officer (DPO)**. The DPO's responsibilities include:
- Monitoring RA 10173 compliance
- Reviewing data protection policies and practices
- Being the point of contact for employee data rights requests
- Notifying the NPC of data breaches

#### **8. Breach Notification**

If a data breach occurs (e.g., unauthorized access, accidental disclosure):
- **Internal notification:** Immediate internal escalation and investigation
- **NPC notification:** Within 72 hours of discovery (if breach poses a significant risk)
- **Employee notification:** Without undue delay if the breach poses a risk to affected individuals
- **Documentation:** Maintain breach register and incident reports

---

### 6.4 Data Sharing & Third Parties

The HRMS often integrates with third parties (e.g., payroll processor, benefits provider, accounting software, government agencies):
- **Data Processing Agreements (DPA):** Any third-party vendor processing employee personal information on behalf of the organization should have a Data Processing Agreement in place, defining security obligations, data access rights, and liability
- **Vendor assessment:** Before integrating a third-party system, assess the vendor's security posture (security certifications, audit reports, incident history)
- **Government reporting:** Sharing employee data with SSS, PhilHealth, Pag-IBIG, and BIR is legally required for statutory compliance; ensure the HRMS can generate compliant reports with appropriate encryption/secure transmission

---

### 6.5 Penalties for Non-Compliance

Violations of RA 10173 can result in serious penalties:
- **Criminal liability:** Imprisonment from 6 months to 7 years, and/or fines from ₱500,000 to ₱4,000,000 (depending on severity)
- **Civil liability:** Damages awarded to affected individuals
- **Administrative penalties:** NPC warnings, orders to comply, or suspension/revocation of registration (for professional data controllers)

Compliance is not optional.

---

## 7. Reporting & Analytics

### 7.1 Statutory Compliance Reports

The HRMS must generate the following mandatory government reports:

#### **SSS Reports**
- **R3 (Contribution Report):** Quarterly submission to SSS showing all employees, their monthly salary credits, and contributions for the quarter; filed electronically via SSS portal

#### **PhilHealth Reports**
- **RF1 (Employer's Remittance Form):** Monthly report of employee and employer contributions; forms the basis for monthly premium remittance

#### **Pag-IBIG Reports**
- **MCRF (Monthly Consolidated Remittance Form):** Monthly list of all employees, their contributions, and member account numbers; filed with Pag-IBIG

#### **BIR Reports**
- **2316 (Annual Certificate of Compensation Income Tax Withheld):** Issued to each employee by January 31 of the following year; summarizes annual gross compensation, tax withheld, and tax-exempt amounts (13th month, benefits, etc.)
- **1601-C (Monthly Remittance Return of Income Tax Withheld at Source):** Filed by the 15th of the following month; shows detailed employee-by-employee tax withholding and aggregate withheld amount
- **Alphalist:** Annual list of all employees, their compensation, and tax withheld; filed by April 15 for the prior calendar year

#### **Payroll Registers**
- **Monthly payroll register:** Summary of all payroll transactions (number of employees, total gross pay, total deductions, total net pay)
- **Detailed payroll register:** Employee-by-employee breakdown (name, gross, each deduction component, net)

---

### 7.2 HR Analytics & Dashboards

In addition to statutory reports, modern HRMS platforms provide business intelligence:

#### **Headcount & Organization:**
- Headcount trends (hires, separations, net change by month/quarter)
- Organization structure visualization (reporting lines, spans of control)
- Headcount by department, location, employment type, salary band

#### **Recruitment & Hiring:**
- Open requisitions and fill rate
- Time-to-hire (average days from job open to hire)
- Candidate pipeline by stage
- Hiring funnel (applicants → interviewed → offered → hired)

#### **Turnover & Attrition:**
- Voluntary vs. involuntary separations
- Turnover rate (separations ÷ average headcount × 100)
- Attrition by department, tenure, job level
- Exit interview insights (reasons for leaving)

#### **Time & Attendance:**
- Absenteeism rate (absent days ÷ total working days × 100)
- Tardiness frequency (repeated late arrivals by employee)
- Overtime trends (hours and cost by department/period)
- Shift coverage (unfilled shifts, overtime impact)

#### **Leave Utilization:**
- Leave taken by type (SIL, vacation, sick, maternity, etc.)
- Leave balance snapshot (accrued vs. used vs. remaining)
- Leave liability (total unused leave owed to employees; material for financial statements)

#### **Payroll Cost Analysis:**
- Labor cost as a percentage of revenue
- Cost per employee (total payroll ÷ headcount)
- Wage inflation trends
- Overtime cost as % of payroll
- Statutory contribution cost

#### **Performance & Development:**
- Performance rating distribution (bell curve, performance tiers)
- Training participation and completion rates
- Certification status (compliance certifications, professional skills)
- Promotion rate and internal mobility

---

## 8. Implementation & Non-Functional Requirements

### 8.1 System Architecture & Scalability

#### **Scalability**
- The HRMS should handle growth without performance degradation: typically, should support 10,000+ employees in a single instance
- Database indexing on frequently queried fields (employee ID, department, date ranges)
- Consider cloud-based deployment (SaaS) for automatic scaling, or on-premise with load balancing

#### **Performance**
- Payroll processing: Monthly payroll computation for 1,000 employees should complete in <5 minutes
- Report generation: Year-end or compliance reports should generate within acceptable timeframes (typically < 1 hour for large datasets)
- API response time: <2 seconds for common queries (employee lookup, leave balance, payslip view)

#### **Availability & Disaster Recovery**
- Uptime SLA: typically 99.5% or higher
- Automated backups: daily snapshots; retain for at least 30 days
- Disaster recovery plan: redundant databases, failover mechanisms; RTO (recovery time objective) typically <4 hours; RPO (recovery point objective) <1 hour

---

### 8.2 Role-Based Access Control (RBAC)

The HRMS must support granular permissions:

| Role | Typical Permissions |
|---|---|
| **HR Administrator** | Full access to all modules; user management; system configuration |
| **Payroll Administrator** | Payroll module; access to sensitive salary/deduction data; cannot modify (only HR can); report generation |
| **Manager** | View own team's data (attendance, leave, performance); approve leave/overtime requests; cannot view salary |
| **Employee** | View own data (payslip, leave balance, attendance); request leave/overtime; update personal info |
| **Finance** | Payroll cost data, labor cost reports; no access to individual salary details |
| **Compliance/Legal** | Access to statutory reports, policies, audit logs; no payroll computation access |

Fine-grained permissions should extend to field-level (e.g., salary data is hidden from non-payroll staff; medical leave reason is hidden from non-HR staff).

---

### 8.3 Configurability & Customization

The HRMS should be configurable (without coding) for:

- **Payroll rules:** Statutory rates (SSS, PhilHealth, Pag-IBIG, tax brackets) updatable via admin interface; ability to define custom deductions/allowances
- **Leave policies:** Define custom leave types, accrual rules, eligibility criteria, carryover limits, conversion to cash rules
- **Pay cycle:** Define payroll frequency (monthly, semi-monthly, biweekly, weekly)
- **Company structure:** Define departments, cost centers, reporting lines
- **Government/regional data:** Regional minimum wage mapping, holiday calendars, statutory leave entitlements
- **Reporting:** Create custom reports via drag-and-drop report builder or SQL (for admin users)
- **Workflows:** Define approval chains (e.g., leave request → manager approval → HR confirmation)
- **Notifications:** Customize email templates, reminders (e.g., payslip notification, leave balance warning)

---

### 8.4 Integration with External Systems

#### **Biometric & Time Tracking**
- Integration with common biometric devices (facial recognition, fingerprint, RFID) via APIs or file uploads
- Automated sync of attendance data to HRMS; typically daily or real-time via API

#### **Banking & Payroll Disbursement**
- ACH / bank file generation (BancNet, PhilPay format, or bank-specific format)
- Automated fund transfer file creation for payroll deposits
- Bank reconciliation support (matching disbursed amounts with bank statement)

#### **Government Portals & E-Filing**
- **BIR**: Integration with BIR e-services for 1601-C, alphalist, and 2316 filing
- **SSS**: Automated R3 report generation and filing via SSS portal
- **PhilHealth**: RF1 report generation; may integrate with PhilHealth HESAP portal
- **Pag-IBIG**: MCRF report generation; integration with Pag-IBIG portal

#### **Accounting Software**
- Integration with ERP/accounting systems (SAP, Oracle, QuickBooks, etc.)
- Real-time sync of payroll entries to GL (general ledger) for financial reporting

#### **Benefits Providers**
- Integration with HMO providers for enrollment, claims processing, member list uploads
- Integration with insurance vendors for premium calculation and reporting

#### **Employee Verification Services**
- SSS/PhilHealth/Pag-IBIG number validation (batch lookups to confirm validity)
- Government ID verification (if integrated with PSA birth registry, NBI, etc.)

---

### 8.5 Audit Logging & Compliance Tracking

- **Who, what, when:** Every significant action should be logged (user ID, action, timestamp, record ID)
- **Change history:** Auditable trail of changes (old value → new value) for sensitive fields (salary, leave balance, employee status)
- **Regulatory compliance tracking:** Flag when statutory rates change; alert admin to update configuration
- **Report audit trail:** Log who generated reports, when, and what data was accessed
- **Access logs:** Track all logins, failed authentication attempts, data access (for DPO/privacy reviews)

---

### 8.6 Data Migration & Legacy Integration

When implementing an HRMS or migrating from legacy systems:
- **Data mapping:** Define how legacy employee records, payroll history, leave balances map to the new HRMS schema
- **Validation:** Cleanse and validate data (e.g., remove duplicates, correct SSS numbers, reconcile leave balances)
- **Parallel run:** Run both old and new system for a period (e.g., 1–2 payroll cycles) to validate numbers match
- **Cut-over plan:** Define the date when the new system becomes authoritative; communicate to all users
- **Data archival:** Legacy data should remain accessible (for historical reports, audits) but typically read-only in the new system

---

### 8.7 Training & Change Management

- **User training:** HR staff, managers, employees need training on HRMS features relevant to their role
- **Documentation:** System admin guide, end-user guides, FAQ, video tutorials
- **Help desk/support:** Dedicated support team for issues; escalation procedures
- **Phased rollout:** Consider rolling out features gradually (e.g., ESS first, then manager approval workflows, then full payroll integration)
- **Feedback loops:** Gather user feedback and incorporate improvements post-launch

---

## 9. Summary: HRMS Localization for the Philippines

### 9.1 Key Localization Priorities

1. **Statutory deductions:** Implement SSS (15% with EC fee), PhilHealth (5%), Pag-IBIG (2%+2%), and BIR withholding (TRAIN brackets) with automatic updates
2. **Leave entitlements:** Code all statutory leaves (SIL, maternity, paternity, solo parent, gynecological, VAWC) with proper accrual and eligibility checks
3. **Pay rules:** Implement overtime (+25%), night shift differential (+10%), rest/holiday premiums (130–260%), and regional minimum wage validation
4. **13th month pay:** Annual computation, tax treatment, and separation prorating
5. **Government reporting:** Generate SSS R3, PhilHealth RF1, Pag-IBIG MCRF, BIR 1601-C, 2316, and alphalist in compliance format
6. **Data privacy:** Implement RA 10173 compliance (encryption, RBAC, audit logs, data subject rights, breach notification)
7. **Flexibility:** Support regional variations, CBAs, and company-specific policies via configurable fields and workflows

### 9.2 Ongoing Maintenance

The HRMS requires annual maintenance to stay compliant:
- **Rate updates (May/June):** RTWPB regional minimum wage announcements
- **Statutory rate reviews (December/January):** SSS, PhilHealth, Pag-IBIG, and BIR may announce changes effective the following year
- **Holiday calendar:** Confirm regular holidays and special non-working days each year (some are presidential declarations)
- **Tax bracket review:** BIR typically maintains current TRAIN brackets but may announce adjustments
- **Law/policy changes:** Monitor DOLE, NPC, and government circulars for labor law updates

---

## Sources & Legal References

### Philippine Labor & Employment Laws

- **Labor Code of the Philippines** (Presidential Decree No. 442, as amended)
  - Governs employment relationships, wages, working hours, rest days, leave entitlements (SIL), overtime and premium pay, minimum wage, employment termination
  - Administering agency: Department of Labor and Employment (DOLE) — www.dole.gov.ph

- **Social Security Act of 2018** (Republic Act No. 11199)
  - Mandates SSS contributions; sets rates and salary credit ceilings; provides retirement, disability, death, sickness, and maternity benefits
  - Administering agency: Social Security System (SSS) — www.sss.gov.ph

- **Universal Health Care Act** (Republic Act No. 11223)
  - Mandates PhilHealth contributions; sets rates and income ceilings; ensures universal health insurance coverage
  - Administering agency: Philippine Health Insurance Corporation (PhilHealth) — www.philhealth.gov.ph

- **Home Development Mutual Fund Law** (Presidential Decree No. 1752, as amended; current rules per HDMF Circular No. 460, effective February 2024)
  - Mandates Pag-IBIG contributions; sets rates, salary ceilings, and member account rules
  - Administering agency: Pag-IBIG Fund / Home Development Mutual Fund (HDMF) — www.pagibigfund.org.ph

- **Tax Reform for Acceleration and Inclusion (TRAIN) Law** (Republic Act No. 10963)
  - Establishes personal income tax brackets and withholding rates effective January 2023 onward
  - Administering agency: Bureau of Internal Revenue (BIR) — www.bir.gov.ph

- **13th Month Pay Law** (Presidential Decree No. 851)
  - Mandates one additional month's compensation for all rank-and-file employees annually
  - Clarifying regulations: Bureau of Labor Relations (BLR) opinions and DOLE guidelines

### Statutory Leave Laws

- **Expanded Maternity Leave Law** (Republic Act No. 11210)
  - Provides 105 days paid leave for live childbirth (120 days if solo parent); 60 days for miscarriage
  - Administering agency: DOLE

- **Paternity Leave Act** (Republic Act No. 8187)
  - Provides 7 days paid leave for fathers on the first 4 children
  - Administering agency: DOLE

- **Solo Parents' Welfare Act** (Republic Act No. 8972, as amended by Republic Act No. 11861)
  - Provides 7 days annual paid leave for solo parents (non-cumulative)
  - Administering agency: Department of Social Welfare and Development (DSWD); enforcement through DOLE
  - www.dswd.gov.ph for Solo Parent ID requirements

- **Magna Carta of Women** (Republic Act No. 9710)
  - Provides gynecological leave (up to 60 days paid) for women undergoing medical treatment
  - Administering agency: Philippine Commission on Women (PCW); enforcement in the private sector through DOLE

- **Anti-Violence Against Women and Their Children Act** (Republic Act No. 9262)
  - Provides up to 10 days paid leave for women victims of violence
  - Administering agency: DOLE

### Data Privacy & Security

- **Data Privacy Act of 2012** (Republic Act No. 10173)
  - Governs collection, processing, storage, and use of personal information
  - Requires data security, privacy policies, consent, and data subject rights (access, correction, erasure, portability)
  - Administering agency: National Privacy Commission (NPC) — www.privacy.gov.ph
  - Penalties: Criminal (6 months – 7 years imprisonment, ₱500,000–₱4,000,000 fine) and civil liability

### Wage & Employment Standards

- **Regional Tripartite Wages and Productivity Boards (RTWPB)**
  - Determine regional daily and hourly minimum wage rates; typically updated annually (often effective May 1)
  - Governed by DOLE
  - Visit DOLE website for region-specific rates: www.dole.gov.ph

---

## Document Metadata

- **Document Date:** June 2026
- **Applicability:** Philippine employment law and best practice HRMS design
- **Audience:** HRMS vendors, HR practitioners, organizational leaders, compliance officers
- **Disclaimer:** This document is for reference only. Rates and legal requirements are subject to change. Organizations must verify all statutory requirements with the relevant Philippine government agencies (SSS, PhilHealth, Pag-IBIG, BIR, DOLE, NPC) before implementation.
- **Version:** 1.0

---

*End of Document*
