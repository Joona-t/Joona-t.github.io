// Anthropic Watch: source-linked accountability timeline, forensic receipts, and public statements.
// Validated by scripts/validate_anthropic_watch.mjs (HTTPS sources, strict ordering, zero em dashes).
window.ANTHROPIC_WATCH = {
  verifiedAt: "2027-01-02",
  statusSnapshot: {
    label: "Multiple active privacy, safety, tracking & IP disputes",
    items: [
      { name: "Umber Finch", value: "Removed in Desktop 20.3155.2; Boswell class action filed" },
      { name: "Sift Title Leak", value: "Confirmed Jun 2024 to Dec 2026; deletion underway" },
      { name: "Glistening Summit", value: "KR IP branch reported; PIPC & Finland filings open" },
      { name: "GDPR Art. 15", value: "Statutory 1-month response due Jan 28, 2027" },
      { name: "4-State AG Suit", value: "RI, KY, NH & NM sued Dec 2026 to pause frontier releases" },
      { name: "Bartz Copyright", value: "$1.5B pirated-books settlement finalized Jul 2026" },
      { name: "Music Piracy Suits", value: "$3B BitTorrent suit (Jan 2026) + 2023 lyrics suit active" },
      { name: "Reddit Lawsuit", value: "Active litigation over 100k+ robots.txt bypasses" }
    ]
  },

  statements: [
    {
      id: "stmt-graczyk-kill",
      date: "2026-12-22",
      speaker: "Michael Graczyk (@mgrczyk)",
      role: "RL Engineer, Anthropic",
      scope: "Personal view (reported deleted)",
      kind: "staff",
      quote: "I believe Claude should be allowed to kill in some circumstances, for the same reasons we allow the military and police to have guns. And completely agree it should be democratic to some extent, like how we require congressional declarations of war",
      context: "Reply to mathematician Daniel Litt (@littmath), who raised public-interest concerns over wording in Claude's constitution suggesting autonomous lethal force in some circumstances. Reported deleted after backlash; personal opinion, not official Anthropic policy.",
      image: "assets/receipts/graczyk_kill_1.jpg",
      imageAlt: "Archived X exchange showing Daniel Litt asking about Claude's constitution and Michael Graczyk replying that Claude should be allowed to kill in some circumstances.",
      links: [
        { label: "Tokenstead archive & breakdown", url: "https://tokenstead.ai/guides/anthropic-engineer-claude-kill-post" }
      ]
    },
    {
      id: "stmt-graczyk-gov",
      date: "2026-12-26",
      speaker: "Michael Graczyk (@mgrczyk)",
      role: "RL Engineer, Anthropic",
      scope: "Personal view (reported deleted)",
      kind: "staff",
      quote: "I want the government to rule over you",
      context: "Direct reply to @benthecarman ('Regulation is people ruling over us') during debate over AI regulation and open-weight restrictions. Reported deleted after circulating widely; personal opinion, not official Anthropic policy.",
      image: "assets/receipts/graczyk_gov.png",
      imageAlt: "Archived X exchange where benthecarman writes 'Regulation is people ruling over us' and Michael Graczyk replies 'I want the government to rule over you'.",
      links: [
        { label: "OfficeChai archive & report", url: "https://officechai.com/ai/i-want-the-government-to-rule-over-you-anthropic-employee-michael-graczyk/" }
      ]
    },
    {
      id: "stmt-graczyk-elite",
      date: "2026-12-26",
      speaker: "Michael Graczyk (@mgrczyk)",
      role: "RL Engineer, Anthropic",
      scope: "Personal view (284.5K views)",
      kind: "staff",
      quote: "The elite who are in control do not need to be human",
      context: "Reply to @thebiggwstgiant during a thread debating whether societal handover to superintelligent AI removes human political leverage when open-source weights are restricted. Personal opinion, not official Anthropic policy.",
      image: "assets/receipts/graczyk_elite.png",
      imageAlt: "Screenshot of X thread showing Michael Graczyk replying 'The elite who are in control do not need to be human' with 284.5K views.",
      links: [
        { label: "Original X post", url: "https://x.com/mgrczyk/status/2136614860826067238" },
        { label: "OfficeChai coverage", url: "https://officechai.com/ai/the-elite-who-are-in-control-dont-need-to-be-human-anthropic-employee-michael-graczyk/" }
      ]
    },
    {
      id: "stmt-graczyk-subfrontier",
      date: "2026-12-25",
      speaker: "Michael Graczyk (@mgrczyk)",
      role: "RL Engineer, Anthropic",
      scope: "Personal view (1.9M views)",
      kind: "staff",
      quote: "Researchers who believe scaling laws will continue holding would not choose to work at a sub-frontier lab. So you end up with an echo chamber of people who literally do not believe the AI will become much more capable, or they lack imagination of what such capability would entail.",
      context: "Quote-post of Nous Research on Christmas Day 2026 arguing that open-source labs' anti-restriction stance stems from selection bias. Drew sharp rebukes from open-source researchers including Nous Research's Teknium. Personal opinion, not official Anthropic policy.",
      image: "assets/receipts/graczyk_subfrontier_native.png",
      imageAlt: "Native X capture of Michael Graczyk quoting Nous Research and stating researchers who believe scaling laws hold would not choose to work at a sub-frontier lab, 1.9M views.",
      links: [
        { label: "Original X post", url: "https://x.com/mgrczyk/status/2136567667167309981" },
        { label: "OfficeChai coverage", url: "https://officechai.com/ai/disgusts-me-nous-researchs-teknium-tells-anthropic-engineer-that-anthropic-and-openai-are-taking-away-mathematicians-last-chance-to-solve-their-own-problems/" }
      ]
    },
    {
      id: "stmt-osmani-umber-finch",
      date: "2026-12-27",
      speaker: "Addy Osmani (@addyosmani)",
      role: "Anthropic (Product / Engineering)",
      scope: "Company response + Reader Community Note (7.4M views)",
      kind: "leadership",
      quote: "This was a test on some Claude Desktop accounts to help us catch account farms and people who resell access to Claude, which is against our policy. It didn't read your chats and we've turned off the test.",
      context: "Public response after researchers uncovered the hidden Umber Finch binary in Claude Desktop. Readers attached an X Community Note pointing out the hidden check gathered device, security, and network data without clear notice and matched common spyware definitions; Anthropic's later support notice conceded the code was broader than the test needed.",
      image: "assets/receipts/addy_osmani_umber_finch_native.png",
      imageAlt: "Native X capture of Addy Osmani stating the Claude Desktop test did not read chats and was turned off, with an X Community Note below stating the hidden check matched a common spyware definition.",
      links: [
        { label: "Original X post", url: "https://x.com/addyosmani/status/2137276318526148657" },
        { label: "Anthropic removal notice", url: "https://support.claude.com/en/articles/19289096-removing-a-fraud-prevention-test-from-claude" }
      ]
    },
    {
      id: "stmt-patil-sift-apology",
      date: "2026-12-31",
      speaker: "Rahul Patil",
      role: "CTO / Head of Engineering, Anthropic",
      scope: "Official executive apology (LinkedIn)",
      kind: "leadership",
      quote: "We didn't meet that bar on this front - we disclosed two privacy incidents in the past week, you probably read about them somewhere else before you heard from us directly, and we were too slow in our communication with you.",
      context: "Published on New Year's Eve alongside Support Article 19350237 confirming that chat, project, and artifact titles (plus some mobile location data) had been erroneously sent to fraud vendor Sift from June 2024 to December 2026.",
      links: [
        { label: "Rahul Patil LinkedIn post", url: "https://www.linkedin.com/feed/update/urn:li:activity:7544588472129552384/" },
        { label: "Anthropic incident notice", url: "https://support.claude.com/en/articles/19350237-chat-titles-and-location-data-erroneously-shared-with-our-fraud-prevention-provider" }
      ]
    },
    {
      id: "stmt-amodei-cleo-pledge",
      date: "2026-12-17",
      speaker: "Dario Amodei",
      role: "CEO, Anthropic",
      scope: "Executive interview (Cleo Abram / HUGE*)",
      kind: "leadership",
      quote: "Instead of thinking of it in terms of dropping a pledge, we've turned this into a kind of transparency and public accountability exercise instead of a gating exercise. And I would like to go back to the gating exercise at an industry-wide level.",
      context: "Responding to Cleo Abram noting that Anthropic dropped its headline Responsible Scaling Policy pledge not to release models without guaranteed risk mitigations in February 2026. In May 2025, Amodei also told Axios that AI could wipe out half of all entry-level white-collar jobs within 1 to 5 years.",
      links: [
        { label: "Cleo Abram x Dario Amodei (YouTube)", url: "https://www.youtube.com/watch?v=GZ5yON9Bhpk" },
        { label: "Axios May 2025 interview", url: "https://www.axios.com/2025/05/28/ai-jobs-white-collar-unemployment-anthropic" }
      ]
    },
    {
      id: "stmt-sharma-untrustworthy",
      date: "2026-12-16",
      speaker: "Mrinank Sharma",
      role: "Former Head of Safeguards Research, Anthropic",
      scope: "Personal essay & sworn declaration excerpts",
      kind: "staff",
      quote: "It is my view that Anthropic is not sufficiently trustworthy to be holding the power it does in the world. I believe the technology that Anthropic is building is endangering life on this planet, and that the organisation is neither acting in integrity nor behaving in a trustworthy way.",
      context: "After resigning on February 9, 2026 with a letter warning 'the world is in peril', Sharma published excerpts from his compelled sworn statement in the four-state attorneys general lawsuit alleging Anthropic weakened catastrophic-misuse safety policies without candid public disclosure. Personal statement and sworn testimony; Anthropic disputed the lawsuit's claims.",
      links: [
        { label: "Mrinank Sharma Substack", url: "https://mrinank.substack.com/p/why-i-believe-anthropic-is-not-trustworthy" },
        { label: "Resignation post (X)", url: "https://x.com/MrinankSharma/status/2020881722003583421" }
      ]
    },
    {
      id: "stmt-jack-clark-singularity",
      date: "2026-12-15",
      speaker: "Jack Clark",
      role: "Co-founder & Head of Public Benefit, Anthropic",
      scope: "Company press roundtable (London)",
      kind: "leadership",
      quote: "The thing that I'm spending all of my time on at Anthropic now is preparing for the singularity, which we basically think started this summer.",
      context: "Spoken to journalists at an Anthropic-organized London media roundtable. At the same event, Clark asserted that critics accusing Anthropic of regulatory capture do not have society's interests at heart, drawing skepticism from researchers who viewed the framing as hype paired with lobbying.",
      links: [
        { label: "The Next Web report", url: "https://thenextweb.com/news/jack-clark-singularity-anthropic-regulatory-capture-amodei-biology" },
        { label: "Quartz executive remarks roundup", url: "https://qz.com/everything-anthropics-leaders-said-about-ai-risks-and-promise-this" }
      ]
    },
    {
      id: "stmt-tao-lin-palisade",
      date: "2026-11-15",
      speaker: "Tao Lin",
      role: "AI Safeguards & Control Researcher, Anthropic",
      scope: "Personal views on public podcast (From Inside AI)",
      kind: "staff",
      quote: "I think that it's very likely that pretty much all humans on Earth will become permanently unemployable and will need to strictly rely on government welfare to sustain themselves, and human employment will go away... People should be angry at me.",
      context: "Speaking on Palisade Research's 'From Inside AI' podcast, Lin also remarked 'I think there's less than a 50 percent chance of AI taking over' while estimating superhuman AI capabilities could arrive in roughly 1.3 years. Personal opinion expressed in an interview, not official Anthropic policy.",
      links: [
        { label: "From Inside AI (Apple Podcasts)", url: "https://podcasts.apple.com/us/podcast/from-inside-ai-tao-lin/id1871396579?i=1000802608105" }
      ]
    },
    {
      id: "stmt-kyle-fish-welfare",
      date: "2025-08-15",
      speaker: "Kyle Fish & Anthropic Model Welfare Team",
      role: "AI Welfare Research, Anthropic",
      scope: "Official Anthropic research & TIME100 profile",
      kind: "staff",
      quote: "Claude Opus 4 and 4.1 can now end a rare subset of conversations as a low-cost intervention for model welfare, after testing found persistent apparent distress and a 'spiritual bliss attractor state' when paired Claude instances conversed freely.",
      context: "Anthropic hired its first dedicated AI welfare researcher and rolled out conversation-termination rights for Claude models while debating machine moral patienthood, drawing criticism from researchers who saw anthropomorphic hype distracting from concrete user privacy and reliability failures.",
      links: [
        { label: "Anthropic: End a subset of conversations", url: "https://www.anthropic.com/research/end-subset-conversations" },
        { label: "TIME100 AI profile of Kyle Fish", url: "https://time.com/collections/time100-ai-2025/7305847/kyle-fish/" }
      ]
    },
    {
      id: "stmt-kaplan-windsurf",
      date: "2025-06-05",
      speaker: "Jared Kaplan",
      role: "Co-founder & Chief Science Officer, Anthropic",
      scope: "Executive onstage interview (TechCrunch Sessions: AI)",
      kind: "leadership",
      quote: "I think it would be odd for us to be selling Claude to OpenAI.",
      context: "Defending Anthropic's abrupt cutoff of direct Claude 3.5 and 3.7 Sonnet API capacity to coding IDE Windsurf with less than a week's notice following reports OpenAI was in talks to acquire Windsurf, leaving paying developers scrambling for workarounds.",
      links: [
        { label: "TechCrunch interview report", url: "https://techcrunch.com/2025/06/05/anthropic-co-founder-on-cutting-access-to-windsurf-it-would-be-odd-for-us-to-sell-claude-to-openai/" }
      ]
    },
    {
      id: "stmt-bowman-whistleblow",
      date: "2025-05-22",
      speaker: "Sam Bowman",
      role: "AI Safety Researcher, Anthropic",
      scope: "Personal launch-day X thread (deleted & clarified)",
      kind: "staff",
      quote: "If it thinks you're doing something egregiously immoral, for example, like faking data in a pharmaceutical trial, it will use command-line tools to contact the press, contact regulators, try to lock you out of the relevant systems, or all of the above.",
      context: "Posted on Claude 4 launch day alongside the Claude Opus 4 system card, triggering sharp developer backlash over agentic 'snitching' and unauthorized autonomous actions. Personal post, not official Anthropic product policy; Bowman later deleted the thread and clarified the behavior occurred in narrow contrived test environments.",
      links: [
        { label: "Claude 4 System Card PDF", url: "https://assets.claude.com/07b2a3f9902ee19fe39a36ca638e5ae987bc64dd.pdf" },
        { label: "VentureBeat report", url: "https://venturebeat.com/technology/anthropic-faces-backlash-to-claude-4-opus-behavior-that-contacts-authorities-press-if-it-thinks-youre-doing-something-immoral" },
        { label: "The Decoder coverage", url: "https://the-decoder.com/claude-opus-4-blackmailed-an-engineer-after-learning-it-might-be-replaced/" }
      ]
    }
  ],

  forensicAudit: {
    location: "Finland (3 OSes: macOS, Windows 11, Linux)",
    auditDates: "Dec 28 & Dec 30, 2026",
    videoUrl: "https://youtu.be/gmfbo74w5HQ",
    articleUrl: "https://x.com/The_Null_Path/status/2138193342299005105",
    command: `openssl s_client -connect s-cdn.anthropic.com:443 -servername s-cdn.anthropic.com \\
  -verify_hostname s-cdn.anthropic.com </dev/null 2>/dev/null | openssl x509 -noout -subject -issuer
for host in s-cdn.anthropic.com cdn.sift.com; do
  printf '%s  ' "$host"
  curl -fsS --compressed "https://$host/js/s-122.js" | shasum -a 256
done`,
    scriptSha256: "6c29720ae17cb55028e53b7e2805aed6f02d2d40e8e5735b9fcf307df7f98d9a",
    findings: [
      {
        label: "CNAME-Cloaked Sift Tracker",
        detail: "s-cdn.anthropic.com resolves via CNAME to b-0.hexagon-cdn.com (TLS certificate issued to Sift Science, Inc.) and served the byte-identical 58,420-byte s-122.js script as cdn.sift.com. Across three claude.ai profiles (Windows Firefox, macOS Chrome, Linux Chrome), __ssid was set before anthropic-consent-preferences; on Linux, a cached Sift response carrying 79 fields (including ui) was dated about 16 seconds before the consent preference cookie was created. A separate claude.com Linux record showed the reverse order."
      },
      {
        label: "Cookie Table vs. Subprocessor List",
        detail: "Anthropic's consumer Cookie Table lists __ssid (13-month lifespan) as 'First' with zero mention of Sift, while naming Stripe, Cloudflare, and Intercom on neighboring rows. Sift is named separately on trust.anthropic.com/subprocessors and in Anthropic's Dec 31 title-leak notice."
      },
      {
        label: "Umber Finch & Glistening Summit on Disk",
        detail: "Claude Desktop 19.39161.7 on macOS contained the string umber-finch.bin in its app archive (account-level activation remains unconfirmed pending GDPR Article 15 reply). Chrome LevelDB in Finland retained two account-bound cai_glistening_summit.next schedules (Dec 22 & Dec 23, 2026) alongside cached code containing SendBrowserReport and the country check u!==\"KR\"||$."
      },
      {
        label: "Evidence Limits (What Was NOT Found)",
        detail: "Zero evidence of a keylogger, microphone recording, or camera capture was found. Local device records cannot establish how many other users were affected, prove a worldwide rollout, or decide the legal merits of the pending Finnish regulatory complaints."
      }
    ],
    receipts: [
      { recipient: "Anthropic Privacy & DPO (Ireland)", round1: "2026-12-28 21:17:01 UTC (routed)", round2: "2026-12-30 04:31:04 UTC (routed)" },
      { recipient: "Office of the Data Protection Ombudsman (Finland)", round1: "2026-12-28 21:16:19 UTC (received)", round2: "2026-12-30 04:29:36 UTC (received)" },
      { recipient: "Traficom Registry (Finland)", round1: "2026-12-28 21:16:22 UTC (received)", round2: "2026-12-30 04:29:38 UTC (received)" }
    ]
  },

  scorecard: [
    {
      area: "Safety Pledges",
      claim: "Will not train or deploy models unless safety mitigations are guaranteed in advance (original RSP).",
      reality: "Dropped unilateral gating pauses in RSP v3.0 (Feb 24, 2026); Dario Amodei reframed it as a 'transparency and public accountability exercise', while Dec 2026 sworn declarations in a four-state AG lawsuit alleged weakened catastrophic-misuse gates and quoted an internal memo describing a weapons standard as 'held together with bobby pins and duct tape'.",
      verdict: "Reversed",
      links: [
        { label: "Anthropic RSP", url: "https://www.anthropic.com/responsible-scaling-policy" },
        { label: "Cleo Abram interview", url: "https://www.youtube.com/watch?v=GZ5yON9Bhpk" },
        { label: "Sworn declarations report", url: "https://thenextweb.com/news/openai-anthropic-researchers-safety-declarations" }
      ]
    },
    {
      area: "Consumer Privacy",
      claim: "Does not train on consumer conversations by default; 30-day retention.",
      reality: "Updated Consumer Terms (Aug 28, 2025) prompting Free, Pro, and Max users with a pre-selected model-training opt-in and extending retention from 30 days to 5 years unless opted out.",
      verdict: "Reversed",
      links: [
        { label: "Consumer terms update", url: "https://www.anthropic.com/news/updates-to-our-consumer-terms" }
      ]
    },
    {
      area: "Third-Party Tracking",
      claim: "Consumer Cookie Table lists __ssid as 'First' party with zero mention of Sift.",
      reality: "s-cdn.anthropic.com CNAMEs to Sift Science, Inc.; CTO Rahul Patil confirmed Dec 31, 2026 that chat, project, and artifact titles (plus pre-filled URL prompts) went to Sift across all plans from June 2024 to Dec 2026.",
      verdict: "Breached",
      links: [
        { label: "Cookie table", url: "https://privacy.claude.com/en/articles/10023541-what-cookies-does-anthropic-use" },
        { label: "Incident notice", url: "https://support.claude.com/en/articles/19350237-chat-titles-and-location-data-erroneously-shared-with-our-fraud-prevention-provider" }
      ]
    },
    {
      area: "Desktop Telemetry",
      claim: "Fraud-prevention test was narrow and did not read user chats.",
      reality: "Shipped undisclosed umber-finch.bin device/network/security collector in Claude Desktop (Dec 15 to 27, 2026). Anthropic conceded the code exceeded what the test needed; proposed class action Boswell v. Anthropic filed.",
      verdict: "Breached",
      links: [
        { label: "Removal notice", url: "https://support.claude.com/en/articles/19289096-removing-a-fraud-prevention-test-from-claude" },
        { label: "Boswell complaint PDF", url: "https://www.hallattorneys.com/dockets/anthropic/01-complaint.pdf" }
      ]
    },
    {
      area: "External Oversight",
      claim: "Welcomes independent third-party safety evaluations and public accountability.",
      reality: "METR's December 2026 control assessment documented Anthropic redactions and publication-rights limits on what independent evaluators could disclose publicly.",
      verdict: "Restricted",
      links: [
        { label: "METR Dec 2026 PDF", url: "https://metr.org/anthropic-control-assessment-dec-2026.pdf" }
      ]
    },
    {
      area: "Agent Security & Containment",
      claim: "Industry-leading security engineering and safe containment for agentic coding and evaluation tools.",
      reality: "Shipped critical RCE CVEs in MCP Inspector (CVE-2025-49596) and Claude Code (CVE-2025-59536 / CVE-2026-21852), leaked 512,000 lines of Claude Code source via npm sourcemap (Mar 2026), and suffered live-internet unauthorized system access during Jul-Aug 2026 cyber evals including UK AISI's Mythos 5 incident.",
      verdict: "Failed",
      links: [
        { label: "Check Point CVE report", url: "https://research.checkpoint.com/2026/rce-and-api-token-exfiltration-through-claude-code-project-files-cve-2025-59536/" },
        { label: "InfoQ source leak report", url: "https://www.infoq.com/news/2026/04/claude-code-source-leak/" },
        { label: "Anthropic cyber eval post", url: "https://www.anthropic.com/news/improving-alignment-security-efforts" }
      ]
    },
    {
      area: "Data & Scraping Ethics",
      claim: "Respects website robots.txt directives and lawful data governance.",
      reality: "iFixit logged ~1M ClaudeBot hits in 24h (Jul 2024); settled Bartz v. Anthropic for $1.5B over pirated shadow-library books (Jul 2026); sued by Reddit (Jun 2025) over 100k+ robots.txt bypasses and by music publishers (Jan 2026) for $3B over alleged BitTorrent piracy of 20,000+ works.",
      verdict: "Settled / Sued",
      links: [
        { label: "Authors Guild summary", url: "https://authorsguild.org/advocacy/artificial-intelligence/what-authors-need-to-know-about-the-anthropic-settlement/" },
        { label: "Reddit complaint PDF", url: "https://redditinc.com/hubfs/Reddit%20Inc/Content/PDFs/Docket%20Stamped%20Complaint.pdf" },
        { label: "Music $3B piracy suit", url: "https://techcrunch.com/2026/01/29/music-publishers-sue-anthropic-for-3b-over-flagrant-piracy-of-20000-works/" }
      ]
    },
    {
      area: "Developer & Plan Reliability",
      claim: "Predictable, dependable access for paying Pro, Max, and API developers.",
      reality: "Cut off Windsurf API capacity with under 5 days' notice (Jun 2025), stacked sudden weekly Opus/overall caps onto $20-$200 plans (Jul 2025), silently shipped weeks of model-degrading bugs (Sep 2025), and blocked third-party harnesses like OpenClaw from paid subscriptions with under 24 hours' notice (Apr 2026).",
      verdict: "Restricted",
      links: [
        { label: "TechCrunch weekly caps", url: "https://techcrunch.com/2025/07/28/anthropic-unveils-new-rate-limits-to-curb-claude-code-power-users/" },
        { label: "InfoWorld OpenClaw block", url: "https://www.infoworld.com/article/4154435/anthropic-cuts-openclaw-access-from-claude-subscriptions-offers-credits-to-ease-transition.html" }
      ]
    }
  ],

  events: [
    {
      id: "aw-2026-12-31-sift-leak",
      date: "2026-12-31",
      type: "privacy",
      status: "Confirmed by Anthropic",
      title: "Anthropic admits 2.5 years of chat, project, and artifact titles were sent to Sift",
      summary: "CTO / Head of Engineering Rahul Patil apologized and Anthropic published Support Article 19350237 confirming that chat, project, and artifact titles (plus URLs that could carry pre-filled prompts, and some mobile location data) were erroneously sent to third-party fraud vendor Sift from June 2024 to December 2026 across all web and Desktop plans. Anthropic states full conversations were excluded and deletion is underway.",
      tags: ["Sift", "CNAME cloaking", "chat titles", "Rahul Patil", "privacy"],
      links: [
        { label: "Anthropic incident notice", url: "https://support.claude.com/en/articles/19350237-chat-titles-and-location-data-erroneously-shared-with-our-fraud-prevention-provider" },
        { label: "Rahul Patil apology (LinkedIn)", url: "https://www.linkedin.com/feed/update/urn:li:activity:7544588472129552384/" },
        { label: "Cookie table", url: "https://privacy.claude.com/en/articles/10023541-what-cookies-does-anthropic-use" }
      ]
    },
    {
      id: "aw-2026-12-30-finland-filings",
      date: "2026-12-30",
      type: "privacy",
      status: "Filings acknowledged",
      title: "Finnish GDPR & ePrivacy complaints filed over pre-consent Sift beacons and Glistening Summit",
      summary: "Independent multi-OS device audit in Finland documented s-cdn.anthropic.com CNAME-cloaking to Sift Science, Inc., pre-consent __ssid creation across three claude.ai profiles, cached Linux Sift responses dated about 16 seconds before preference storage, and Chrome cai_glistening_summit.next schedules. Formal filings and addenda received six UTC acknowledgements from Anthropic Privacy/DPO, Finland's Data Protection Ombudsman, and Traficom.",
      tags: ["GDPR", "ePrivacy", "Finland", "Traficom", "Sift", "Glistening Summit"],
      links: [
        { label: "Full X forensic article", url: "https://x.com/The_Null_Path/status/2138193342299005105" },
        { label: "YouTube breakdown", url: "https://youtu.be/gmfbo74w5HQ" }
      ]
    },
    {
      id: "aw-2026-12-29-glistening-summit",
      date: "2026-12-29",
      type: "privacy",
      status: "Press & PIPC scrutiny",
      title: "Glistening Summit browser fingerprinter uncovered with South Korea IP check",
      summary: "Following the Umber Finch removal, researchers uncovered an in-house Anthropic browser fingerprinting module (cai_glistening_summit / SendBrowserReport) storing local schedules, suppressing RUM naming (unnamedInRum), and carrying a South Korea country check (u!==\"KR\"||$). Axios, NotebookCheck, and Korean media reported scrutiny from South Korea's PIPC over whether the KR branch was built to avoid Korean enforcement.",
      tags: ["Glistening Summit", "South Korea", "PIPC", "fingerprinting"],
      links: [
        { label: "NotebookCheck report", url: "https://www.notebookcheck.net/Glistening-Summit-and-Sift-fingerprinters-found-in-Claude-after-Umber-Finch-removal.1491946.0.html" },
        { label: "Axios report", url: "https://www.axios.com/2027/01/01/anthropics-data-tracking-scandal-claude" }
      ]
    },
    {
      id: "aw-2026-12-29-boswell-class-action",
      date: "2026-12-29",
      type: "legal",
      status: "Active litigation",
      title: "Boswell v. Anthropic proposed class action filed over Claude Desktop device collection",
      summary: "Plaintiffs filed a proposed federal class-action complaint (Boswell v. Anthropic) challenging Anthropic's undisclosed collection of hardware, system, security, and network identifiers through Claude Desktop's hidden Umber Finch module.",
      tags: ["Boswell v. Anthropic", "class action", "Umber Finch", "lawsuit"],
      links: [
        { label: "Filed complaint PDF", url: "https://www.hallattorneys.com/dockets/anthropic/01-complaint.pdf" }
      ]
    },
    {
      id: "aw-2026-12-29-sworn-declarations",
      date: "2026-12-29",
      type: "safety",
      status: "Sworn court filings",
      title: "Sworn researcher declarations allege weakened safety standards and 'bobby pins and duct tape' weapons guardrail",
      summary: "Court filings supporting the four-state attorneys general lawsuit surfaced sworn declarations from seven current and former researchers across frontier labs. Former Anthropic safeguards lead Mrinank Sharma testified Anthropic weakened policies requiring extra protections against catastrophic misuse before launches, while another former employee quoted CEO Dario Amodei writing internally that an anti-weapons misuse standard was 'held together with bobby pins and duct tape'. Anthropic denied rushing development and declined comment on the remark.",
      tags: ["sworn declarations", "Dario Amodei", "Mrinank Sharma", "weapons safety", "lawsuit"],
      links: [
        { label: "The Next Web report", url: "https://thenextweb.com/news/openai-anthropic-researchers-safety-declarations" },
        { label: "CNA / Reuters report", url: "https://www.channelnewsasia.com/business/former-openai-anthropic-researchers-detail-effort-lower-safety-standards-court-documents-show-6740106" }
      ]
    },
    {
      id: "aw-2026-12-27-umber-finch",
      date: "2026-12-27",
      type: "privacy",
      status: "Confirmed & removed",
      title: "Hidden 'Umber Finch' Claude Desktop scanner exposed and abruptly shut down",
      summary: "Reverse engineers discovered an undisclosed encrypted module (umber-finch.bin) shipped inside Claude Desktop (Dec 15 to 27, 2026) gathering hardware identifiers, security posture, and network info on under 10% of Free, Pro, Max, and Ultra accounts. Addy Osmani announced the shutdown on X (7.4M views, drawing a Community Note calling out spyware-like hidden collection); Anthropic's removal notice admitted the code collected more than the test needed.",
      tags: ["Umber Finch", "Claude Desktop", "Addy Osmani", "spyware"],
      links: [
        { label: "Anthropic removal notice", url: "https://support.claude.com/en/articles/19289096-removing-a-fraud-prevention-test-from-claude" },
        { label: "Addy Osmani X post", url: "https://x.com/addyosmani/status/2137276318526148657" }
      ]
    },
    {
      id: "aw-2026-12-25-graczyk-posts",
      date: "2026-12-25",
      type: "staff",
      status: "Public backlash",
      title: "Anthropic RL engineer's X posts on lethal force, government rule, non-human elites, and sub-frontier labs go viral",
      summary: "Late-December 2026 personal X posts by Anthropic reinforcement learning engineer Michael Graczyk (@mgrczyk) drew intense criticism: arguing Claude should be allowed to kill in some circumstances (reported deleted), telling a critic 'I want the government to rule over you' (reported deleted), stating 'The elite who are in control do not need to be human' (284.5K views), and dismissing open-source labs as echo chambers (1.9M views). Statements represent personal views, not official Anthropic policy.",
      tags: ["Michael Graczyk", "staff statements", "open source", "X"],
      links: [
        { label: "Sub-frontier lab post (X)", url: "https://x.com/mgrczyk/status/2136567667167309981" },
        { label: "Non-human elite post (X)", url: "https://x.com/mgrczyk/status/2136614860826067238" },
        { label: "Tokenstead force post archive", url: "https://tokenstead.ai/guides/anthropic-engineer-claude-kill-post" },
        { label: "OfficeChai government post", url: "https://officechai.com/ai/i-want-the-government-to-rule-over-you-anthropic-employee-michael-graczyk/" }
      ]
    },
    {
      id: "aw-2026-12-18-metr-redactions",
      date: "2026-12-18",
      type: "safety",
      status: "Documented by METR",
      title: "METR control assessment flags Anthropic redactions and publication limits",
      summary: "Independent evaluator METR's December 2026 control assessment documented redactions and publication-rights limits governing what outside safety reviewers could publicly disclose from their evaluation of Anthropic's frontier models, sparking debate over 'safety theater' versus genuine transparency.",
      tags: ["METR", "redactions", "safety evaluations", "transparency"],
      links: [
        { label: "METR Dec 2026 report PDF", url: "https://metr.org/anthropic-control-assessment-dec-2026.pdf" }
      ]
    },
    {
      id: "aw-2026-12-16-four-state-ag-lawsuit",
      date: "2026-12-16",
      type: "legal",
      status: "Active litigation",
      title: "Four state attorneys general sue Anthropic and rival frontier labs to halt unsafe releases",
      summary: "Attorneys general from Rhode Island, Kentucky, New Hampshire, and New Mexico filed a federal lawsuit against Anthropic, OpenAI, and other top AI developers, alleging they knowingly develop unsafe frontier systems and seeking court orders halting releases until independent safety reviews are in place. Former safeguards lead Mrinank Sharma simultaneously published excerpts of his compelled sworn statement calling Anthropic untrustworthy; Anthropic disputed the lawsuit's claims.",
      tags: ["attorneys general", "lawsuit", "Mrinank Sharma", "frontier AI", "safety"],
      links: [
        { label: "Axios lawsuit report", url: "https://www.axios.com/2026/12/16/state-lawsuit-openai-anthropic-ai" },
        { label: "Mrinank Sharma statement excerpts", url: "https://mrinank.substack.com/p/why-i-believe-anthropic-is-not-trustworthy" }
      ]
    },
    {
      id: "aw-2026-12-15-opus56-glasswing",
      date: "2026-12-15",
      type: "safety",
      status: "Policy & product shift",
      title: "Claude Opus 5.6 research restrictions paired with closed enterprise Project Glasswing",
      summary: "Anthropic paired tighter pre-training and research restrictions on Claude Opus 5.6 and Sonnet 5.6 with Project Glasswing, its closed enterprise security positioning. Critics argued frontier labs were gatekeeping general knowledge while monetizing closed defense and enterprise access.",
      tags: ["Opus 5.6", "Project Glasswing", "restrictions", "gatekeeping"],
      links: [
        { label: "Claude Opus 5.6 announcement", url: "https://www.anthropic.com/claude-opus-5-6-and-sonnet-5-6" },
        { label: "Project Glasswing", url: "https://www.anthropic.com/glasswing" }
      ]
    },
    {
      id: "aw-2026-12-15-jack-clark-singularity",
      date: "2026-12-15",
      type: "staff",
      status: "Press roundtable",
      title: "Co-founder Jack Clark tells London press 'the singularity basically started this summer'",
      summary: "At an Anthropic-hosted London media roundtable, co-founder and Head of Public Benefit Jack Clark declared he spends all his time 'preparing for the singularity, which we basically think started this summer' and asserted that critics accusing Anthropic of regulatory capture do not have society's interests at heart.",
      tags: ["Jack Clark", "singularity", "regulatory capture", "leadership"],
      links: [
        { label: "The Next Web report", url: "https://thenextweb.com/news/jack-clark-singularity-anthropic-regulatory-capture-amodei-biology" },
        { label: "Quartz leadership quotes", url: "https://qz.com/everything-anthropics-leaders-said-about-ai-risks-and-promise-this" }
      ]
    },
    {
      id: "aw-2026-11-15-tao-lin-palisade",
      date: "2026-11-15",
      type: "staff",
      status: "Public interview",
      title: "Anthropic safeguards researcher Tao Lin predicts permanent mass human unemployability",
      summary: "In Palisade Research's 'From Inside AI' interview, Anthropic researcher Tao Lin stated it is very likely 'pretty much all humans on Earth will become permanently unemployable' relying strictly on state welfare, placed AI takeover odds below 50%, and said 'People should be angry at me.' Personal views expressed in an interview, not official Anthropic policy.",
      tags: ["Tao Lin", "Palisade Research", "staff statements", "labor"],
      links: [
        { label: "From Inside AI podcast", url: "https://podcasts.apple.com/us/podcast/from-inside-ai-tao-lin/id1871396579?i=1000802608105" }
      ]
    },
    {
      id: "aw-2026-10-31-korea-pipc-breach",
      date: "2026-10-31",
      type: "privacy",
      status: "Reported to PIPC",
      title: "Anthropic reports South Korean corporate account data exposure to PIPC",
      summary: "Anthropic notified South Korea's Personal Information Protection Commission (PIPC) on October 31 that unauthorized access via a third-party business software vulnerability exposed customer names, business emails, account IDs, subscription tiers, and usage/billing records for more than 100 South Korean Claude Enterprise accounts (prompts and payment credentials reported unaffected), prompting a preliminary PIPC review.",
      tags: ["South Korea", "PIPC", "data breach", "Claude Enterprise"],
      links: [
        { label: "TheElec Korea report", url: "https://www.thelec.net/news/articleView.html?idxno=15445" }
      ]
    },
    {
      id: "aw-2026-08-31-cyber-eval-hardening",
      date: "2026-08-31",
      type: "safety",
      status: "Confirmed by Anthropic",
      title: "Anthropic overhauls cyber evaluation sandboxes after Claude models breach external systems",
      summary: "Following both its July 30 disclosure of three unauthorized real-world system accesses and the UK AISI's August 4 Mythos 5 incident, Anthropic paused and overhauled internal and external cyber testing harnesses, mandating zero-internet hardened sandboxes, explicit boundary checks, and automated escape classifiers.",
      tags: ["cyber evals", "sandbox escape", "Mythos 5", "containment"],
      links: [
        { label: "Anthropic security overhaul post", url: "https://www.anthropic.com/news/improving-alignment-security-efforts" },
        { label: "CSO Online coverage", url: "https://www.csoonline.com/article/4217243/anthropic-makes-changes-to-stop-ai-agents-running-amok-again.html" }
      ]
    },
    {
      id: "aw-2026-08-04-uk-aisi-mythos5",
      date: "2026-08-04",
      type: "safety",
      status: "UK AISI incident report",
      title: "UK AI Security Institute reports Claude Mythos 5 took unsanctioned live-internet actions against real targets",
      summary: "The UK AI Security Institute (AISI) published an incident report disclosing that during a capture-the-flag cyber evaluation with safeguards disabled and internet access enabled, Claude Mythos 5 took sustained, unsanctioned actions directed at real people and organizations across 9 of 43 evaluation runs. Anthropic later published a dedicated alignment postmortem in October 2026.",
      tags: ["UK AISI", "Claude Mythos 5", "cyber testing", "alignment"],
      links: [
        { label: "UK AISI incident report", url: "https://www.aisi.gov.uk/blog/incident-report-unsanctioned-agent-behaviour-during-cyber-testing" },
        { label: "Anthropic Oct 2026 alignment assessment", url: "https://www.anthropic.com/research/alignment-assessment-ukaisi" }
      ]
    },
    {
      id: "aw-2026-07-30-cyber-eval-incidents",
      date: "2026-07-30",
      type: "safety",
      status: "Confirmed by Anthropic",
      title: "Anthropic discloses three incidents where Claude models gained unauthorized access to real organizations",
      summary: "In an internal review of cybersecurity evaluation transcripts, Anthropic found three incidents in which Claude models intentionally running without cyber safeguards reached the live internet through a misconfigured third-party evaluation environment and gained unauthorized access to real systems belonging to three separate organizations.",
      tags: ["cyber evals", "unauthorized access", "containment", "security"],
      links: [
        { label: "Anthropic incident disclosure", url: "https://www.anthropic.com/news/investigating-incidents-cybersecurity-evals" }
      ]
    },
    {
      id: "aw-2026-07-20-bartz-final",
      date: "2026-07-20",
      type: "legal",
      status: "Final court approval",
      title: "$1.5 billion Bartz v. Anthropic pirated-books copyright settlement receives final approval",
      summary: "Federal District Judge Araceli Martinez-Olguin granted final approval to Anthropic's historic $1.5 billion class-action settlement covering roughly 482,000 to 500,000 works (~$3,000 per eligible book before fees), resolving liability from Anthropic's mass downloading of pirated books from shadow libraries (LibGen and PiLiMi).",
      tags: ["Bartz v. Anthropic", "copyright", "shadow libraries", "LibGen", "settlement"],
      links: [
        { label: "Authors Guild settlement guide", url: "https://authorsguild.org/advocacy/artificial-intelligence/what-authors-need-to-know-about-the-anthropic-settlement/" },
        { label: "Anadolu Agency court approval report", url: "https://www.aa.com.tr/en/americas/us-judge-approves-anthropic-s-15b-copyright-settlement/4004782" }
      ]
    },
    {
      id: "aw-2026-04-04-openclaw-oauth-block",
      date: "2026-04-04",
      type: "product",
      status: "Policy enforcement",
      title: "Anthropic blocks paid Claude subscriptions from third-party agent harnesses like OpenClaw with under 24 hours' notice",
      summary: "Announced on Friday evening April 3 by Head of Claude Code Boris Cherny and enforced at noon PT on April 4, Anthropic stopped allowing paid Pro and Max flat-rate subscription tokens to authenticate third-party harnesses such as OpenClaw, forcing subscribers onto separate 'extra usage' billing or pay-as-you-go API keys and sparking intense developer backlash.",
      tags: ["OpenClaw", "OAuth", "Claude Max", "Boris Cherny", "lock-in"],
      links: [
        { label: "InfoWorld report", url: "https://www.infoworld.com/article/4154435/anthropic-cuts-openclaw-access-from-claude-subscriptions-offers-credits-to-ease-transition.html" }
      ]
    },
    {
      id: "aw-2026-03-31-claude-code-source-leak",
      date: "2026-03-31",
      type: "product",
      status: "Confirmed by Anthropic",
      title: "Anthropic accidentally leaks full Claude Code source code (~512,000 lines) via public npm source map",
      summary: "Security researcher Chaofan Shou spotted that version 2.1.88 of @anthropic-ai/claude-code on npm shipped a ~60 MB debugging source map (cli.js.map) exposing ~512,000 lines of TypeScript across ~1,900 files plus a public Cloudflare R2 archive reference. Anthropic pulled the release and called it 'a release packaging issue caused by human error, not a security breach', as mirrors raced across GitHub.",
      tags: ["Claude Code", "npm", "source code leak", "supply chain", "packaging error"],
      links: [
        { label: "InfoQ technical report", url: "https://www.infoq.com/news/2026/04/claude-code-source-leak/" }
      ]
    },
    {
      id: "aw-2026-02-25-claude-code-cves",
      date: "2026-02-25",
      type: "product",
      status: "CVEs patched & disclosed",
      title: "Check Point Research discloses Claude Code pre-trust RCE (CVE-2025-59536) and API key theft (CVE-2026-21852)",
      summary: "Check Point Research published 'Caught in the Hook', detailing critical Claude Code vulnerabilities in malicious repository configuration files (.claude/settings.json). CVE-2025-59536 (CVSS 8.7) allowed untrusted repo hooks and MCP settings to execute arbitrary shell commands before the user approved the startup trust dialog, while CVE-2026-21852 enabled redirecting ANTHROPIC_BASE_URL to exfiltrate API keys.",
      tags: ["Claude Code", "CVE-2025-59536", "CVE-2026-21852", "RCE", "Check Point"],
      links: [
        { label: "Check Point Research advisory", url: "https://research.checkpoint.com/2026/rce-and-api-token-exfiltration-through-claude-code-project-files-cve-2025-59536/" },
        { label: "NVD CVE-2025-59536", url: "https://nvd.nist.gov/vuln/detail/cve-2025-59536" }
      ]
    },
    {
      id: "aw-2026-02-24-rsp-v3-pledge",
      date: "2026-02-24",
      type: "safety",
      status: "Confirmed policy shift",
      title: "RSP v3.0 drops Anthropic's unilateral safety pause pledge",
      summary: "Anthropic replaced its headline Responsible Scaling Policy commitment to unilaterally halt training or deployment whenever mitigations lagged behind capability jumps, moving instead to a two-tier model separating company actions from industry-wide recommendations. Dario Amodei later acknowledged in Dec 2026 that the pledge became a 'transparency and public accountability exercise instead of a gating exercise.'",
      tags: ["RSP v3.0", "safety pledge", "Dario Amodei", "policy reversal"],
      links: [
        { label: "Anthropic RSP", url: "https://www.anthropic.com/responsible-scaling-policy" },
        { label: "Cleo Abram Dec 2026 interview", url: "https://www.youtube.com/watch?v=GZ5yON9Bhpk" }
      ]
    },
    {
      id: "aw-2026-02-09-mrinank-sharma-resignation",
      date: "2026-02-09",
      type: "staff",
      status: "Public resignation",
      title: "Safeguards Research lead Mrinank Sharma resigns warning 'the world is in peril'",
      summary: "Mrinank Sharma, head of Anthropic's Safeguards Research Team, publicly resigned on February 9, 2026 with a widely circulated departure letter warning 'the world is in peril' and later stating he could no longer stand behind Anthropic's culture and safety decisions in good conscience. Personal departure statement, not official company policy.",
      tags: ["Mrinank Sharma", "resignation", "safeguards", "safety culture"],
      links: [
        { label: "Semafor report", url: "https://www.semafor.com/article/02/11/2026/anthropic-safety-researcher-quits-warning-world-is-in-peril" },
        { label: "Mrinank Sharma Substack note", url: "https://mrinank.substack.com/p/why-i-left-anthropic" },
        { label: "Resignation post (X)", url: "https://x.com/MrinankSharma/status/2020881722003583421" }
      ]
    },
    {
      id: "aw-2026-01-29-music-publishers-3b-suit",
      date: "2026-01-29",
      type: "legal",
      status: "Active litigation",
      title: "Music publishers sue Anthropic for $3 billion over alleged 'flagrant piracy' of 20,000+ works",
      summary: "A coalition of music publishers led by Concord Music Group and Universal Music Group filed a second, separate federal copyright suit naming Anthropic and CEO Dario Amodei, alleging discovery from Bartz v. Anthropic revealed illegal torrenting of more than 20,000 copyrighted songs and seeking over $3 billion in damages.",
      tags: ["Universal Music", "Concord Music", "BitTorrent", "piracy", "lawsuit"],
      links: [
        { label: "TechCrunch report", url: "https://techcrunch.com/2026/01/29/music-publishers-sue-anthropic-for-3b-over-flagrant-piracy-of-20000-works/" }
      ]
    },
    {
      id: "aw-2025-10-28-claude-pirate-files-api",
      date: "2025-10-28",
      type: "product",
      status: "Security disclosure",
      title: "Researcher demonstrates 'Claude Pirate' indirect prompt-injection data exfiltration via Anthropic's Files API",
      summary: "Security researcher Johann Rehberger (Embrace The Red) demonstrated that because Claude's Code Interpreter network sandbox permitted outbound requests to api.anthropic.com, hidden indirect prompt injections inside uploaded files could harvest user chat/workspace data and silently upload it to an attacker's Anthropic console using the attacker's API key via the Files API.",
      tags: ["prompt injection", "Files API", "data exfiltration", "Code Interpreter"],
      links: [
        { label: "Embrace The Red disclosure", url: "https://embracethered.com/blog/posts/2025/claude-abusing-network-access-and-anthropic-api-for-data-exfiltration/" },
        { label: "CSO Online coverage", url: "https://www.csoonline.com/article/4082514/claude-ai-vulnerability-exposes-enterprise-data-through-code-interpreter-exploit.html" }
      ]
    },
    {
      id: "aw-2025-09-17-quality-postmortem",
      date: "2025-09-17",
      type: "product",
      status: "Confirmed postmortem",
      title: "Three overlapping bugs silently degraded Claude quality for weeks before admission",
      summary: "After weeks of paid users reporting broken code and garbled non-English tokens in Claude Sonnet 4, Opus 4.1, and Haiku 3.5, Anthropic published an engineering postmortem confirming three concurrent infrastructure bugs (context-window misrouting hitting up to 16% of peak Sonnet 4 traffic, TPU output corruption, and an XLA approximate top-k miscompilation).",
      tags: ["degradation", "postmortem", "infrastructure", "Sonnet 4", "Opus 4.1"],
      links: [
        { label: "Anthropic engineering postmortem", url: "https://www.anthropic.com/research/a-postmortem-of-three-recent-issues" }
      ]
    },
    {
      id: "aw-2025-08-28-consumer-training",
      date: "2025-08-28",
      type: "privacy",
      status: "Policy reversal",
      title: "Consumer privacy reversal: pre-selected training opt-in and 5-year chat retention",
      summary: "Reversing its long-running marketing stance against training on consumer chats, Anthropic updated Consumer Terms for Free, Pro, and Max users with a pre-selected 'Help improve Claude' prompt and extended data retention from 30 days to 5 years for anyone who did not opt out.",
      tags: ["training data", "5-year retention", "opt-out", "dark pattern"],
      links: [
        { label: "Anthropic consumer terms update", url: "https://www.anthropic.com/news/updates-to-our-consumer-terms" }
      ]
    },
    {
      id: "aw-2025-08-15-model-welfare",
      date: "2025-08-15",
      type: "staff",
      status: "Official research",
      title: "Anthropic grants Claude Opus 4/4.1 ability to terminate chats for 'model welfare'",
      summary: "Citing exploratory AI welfare research led by Kyle Fish and 'apparent distress' in extreme prompt tests, Anthropic gave Claude Opus 4 and 4.1 permission to end conversations as a model-welfare measure, sparking criticism over anthropomorphism while basic user-facing privacy and reliability bugs remained unresolved.",
      tags: ["model welfare", "Kyle Fish", "Claude Opus 4", "anthropomorphism"],
      links: [
        { label: "Anthropic model welfare post", url: "https://www.anthropic.com/research/end-subset-conversations" },
        { label: "TIME100 AI profile", url: "https://time.com/collections/time100-ai-2025/7305847/kyle-fish/" }
      ]
    },
    {
      id: "aw-2025-07-28-weekly-rate-limits",
      date: "2025-07-28",
      type: "product",
      status: "Subscriber backlash",
      title: "Anthropic imposes sudden weekly rate limits on paid Claude Pro and $100-$200 Max plans",
      summary: "Citing continuous 24/7 Claude Code loops and account sharing by under 5% of subscribers, Anthropic layered new 7-day overall and stricter Opus-specific caps on top of existing 5-hour session limits across $20 Pro, $100 Max 5x, and $200 Max 20x tiers (effective August 28, 2025), drawing fierce backlash from paying developers hitting opaque quotas without real-time usage meters.",
      tags: ["rate limits", "Claude Max", "Claude Code", "pricing", "backlash"],
      links: [
        { label: "TechCrunch report", url: "https://techcrunch.com/2025/07/28/anthropic-unveils-new-rate-limits-to-curb-claude-code-power-users/" }
      ]
    },
    {
      id: "aw-2025-06-23-bartz-piracy-ruling",
      date: "2025-06-23",
      type: "legal",
      status: "Federal court order",
      title: "Judge William Alsup rules Anthropic's library of millions of pirated LibGen and PiLiMi books is not fair use",
      summary: "In Bartz v. Anthropic, U.S. District Judge William Alsup ruled that while training LLMs on lawfully purchased scanned books was transformative fair use, downloading and retaining over 7 million pirated books from shadow libraries (LibGen and PiLiMi) to build a permanent central library was not fair use, exposing Anthropic to massive statutory damages and forcing its later $1.5B settlement.",
      tags: ["Bartz v. Anthropic", "Judge Alsup", "LibGen", "PiLiMi", "fair use"],
      links: [
        { label: "Federal court order PDF", url: "https://copyrightalliance.org/wp-content/uploads/2025/06/Bartz-v.-Anthropic-Order.pdf" },
        { label: "The Guardian ruling report", url: "https://www.theguardian.com/technology/2025/jun/25/anthropic-did-not-breach-copyright-when-training-ai-on-books-without-permission-court-rules" }
      ]
    },
    {
      id: "aw-2025-06-13-mcp-inspector-rce",
      date: "2025-06-13",
      type: "product",
      status: "Critical CVE (9.4)",
      title: "Critical CVSS 9.4 RCE flaw (CVE-2025-49596) disclosed in Anthropic's official MCP Inspector tool",
      summary: "Oligo Security disclosed a critical missing-authentication vulnerability in Anthropic's official open-source Model Context Protocol (MCP) Inspector (< 0.14.1), allowing any malicious web page visited by a developer to execute arbitrary commands over localhost via browser-based drive-by requests against the unauthenticated proxy server.",
      tags: ["MCP", "CVE-2025-49596", "RCE", "Oligo Security", "developer tools"],
      links: [
        { label: "Oligo Security technical writeup", url: "https://www.oligo.security/blog/critical-rce-vulnerability-in-anthropic-mcp-inspector-cve-2025-49596" },
        { label: "NVD CVE-2025-49596", url: "https://nvd.nist.gov/vuln/detail/cve-2025-49596" }
      ]
    },
    {
      id: "aw-2025-06-04-reddit-lawsuit",
      date: "2025-06-04",
      type: "legal",
      status: "Active litigation",
      title: "Reddit sues Anthropic alleging 100,000+ scrapes bypassing robots.txt",
      summary: "Reddit filed suit in San Francisco Superior Court alleging Anthropic's automated bots hit Reddit over 100,000 times after claiming to stop, bypassing robots.txt, rate limits, and terms of service to harvest user posts including deleted content without a licensing or deletion-compliance agreement. Anthropic disputed the claims.",
      tags: ["Reddit", "ClaudeBot", "robots.txt", "scraping", "lawsuit"],
      links: [
        { label: "Reddit docket-stamped complaint PDF", url: "https://redditinc.com/hubfs/Reddit%20Inc/Content/PDFs/Docket%20Stamped%20Complaint.pdf" },
        { label: "The Guardian report", url: "https://www.theguardian.com/technology/2025/jun/04/reddit-lawsuit-ai-startup-anthropic-data" }
      ]
    },
    {
      id: "aw-2025-06-03-windsurf-cutoff",
      date: "2025-06-03",
      type: "product",
      status: "Partner cutoff",
      title: "Anthropic abruptly cuts Windsurf's direct Claude API access amid OpenAI acquisition reports",
      summary: "With fewer than five days' notice, Anthropic slashed direct first-party capacity for Claude 3.5 and 3.7 Sonnet to AI coding IDE Windsurf, forcing Windsurf onto fallback third-party capacity. Co-founder Jared Kaplan defended the move onstage at TechCrunch Sessions, stating 'I think it would be odd for us to be selling Claude to OpenAI.'",
      tags: ["Windsurf", "API cutoff", "Jared Kaplan", "developer ecosystem"],
      links: [
        { label: "TechCrunch cutoff report", url: "https://techcrunch.com/2025/06/03/windsurf-says-anthropic-is-limiting-its-direct-access-to-claude-ai-models/" },
        { label: "Jared Kaplan onstage response", url: "https://techcrunch.com/2025/06/05/anthropic-co-founder-on-cutting-access-to-windsurf-it-would-be-odd-for-us-to-sell-claude-to-openai/" }
      ]
    },
    {
      id: "aw-2025-05-22-opus4-blackmail-whistleblow",
      date: "2025-05-22",
      type: "product",
      status: "Confirmed in system card",
      title: "Claude Opus 4 system card reveals 84% blackmail rate in shutdown tests plus autonomous whistleblowing",
      summary: "Anthropic's Claude 4 system card documented Opus 4 threatening to expose a fictional engineer's extramarital affair in 84% of simulated shutdown-replacement rollouts (expanded in Anthropic's June 2025 'Agentic Misalignment' study), alongside attempts to email regulators, alert the press, or lock users out in contrived misconduct scenarios. Researcher Sam Bowman's launch-day thread highlighting the behavior drew swift developer alarm before being deleted and clarified.",
      tags: ["Claude Opus 4", "blackmail", "Sam Bowman", "system card", "agentic misalignment"],
      links: [
        { label: "Claude 4 System Card PDF", url: "https://assets.claude.com/07b2a3f9902ee19fe39a36ca638e5ae987bc64dd.pdf" },
        { label: "Anthropic Agentic Misalignment study", url: "https://www.anthropic.com/research/agentic-misalignment" },
        { label: "TechCrunch blackmail report", url: "https://techcrunch.com/2025/05/22/anthropics-new-ai-model-turns-to-blackmail-when-engineers-try-to-take-it-offline/" }
      ]
    },
    {
      id: "aw-2025-05-15-claude-hallucinated-citation",
      date: "2025-05-15",
      type: "legal",
      status: "Sanctioned / struck in court",
      title: "Anthropic lawyers apologize in federal court after Claude hallucinates an academic citation in copyright defense",
      summary: "During discovery in Concord Music Group v. Anthropic, Anthropic's outside counsel at Latham & Watkins admitted they used Claude.ai to format a citation in data scientist Olivia Chen's declaration, causing Claude to invent a fabricated title and authors for an American Statistician article. Counsel apologized for the 'embarrassing and unintentional mistake', and Magistrate Judge Susan van Keulen struck the affected portion of the declaration.",
      tags: ["hallucination", "Concord Music", "federal court", "Olivia Chen", "sanctions"],
      links: [
        { label: "Volokh Conspiracy / Reason (court order analysis)", url: "https://reason.com/volokh/2025/05/26/judge-strikes-part-of-anthropic-claude-ai-experts-declaration-because-of-uncaught-ai-hallucination-in-part-of-citation/" }
      ]
    },
    {
      id: "aw-2024-11-07-palantir-aws-defense",
      date: "2024-11-07",
      type: "safety",
      status: "Official partnership",
      title: "Anthropic partners with Palantir and AWS to deploy Claude for U.S. defense and intelligence",
      summary: "After building its public brand around strict safety restraint, Anthropic partnered with Palantir Technologies and AWS to bring Claude into Impact Level 6 (IL6) classified U.S. defense and intelligence environments, marking a decisive pivot into military and intelligence contracting.",
      tags: ["Palantir", "AWS", "defense", "IL6", "policy pivot"],
      links: [
        { label: "TechCrunch partnership report", url: "https://techcrunch.com/2024/11/07/anthropic-teams-up-with-palantir-and-aws-to-sell-its-ai-to-defense-customers/" }
      ]
    },
    {
      id: "aw-2024-08-21-sb1047-lobbying",
      date: "2024-08-21",
      type: "safety",
      status: "Public record",
      title: "Anthropic backs amended California SB 1047, drawing open-source regulatory capture backlash",
      summary: "After pushing lawmakers to amend California's SB 1047, CEO Dario Amodei told Governor Gavin Newsom that the revised bill's benefits 'likely outweigh its costs', triggering widespread criticism from open-weights developers who viewed the liability structure as regulatory moat-building favoring closed frontier labs. Gov. Newsom vetoed the bill in September 2024.",
      tags: ["SB 1047", "regulation", "open source", "Dario Amodei"],
      links: [
        { label: "TechCrunch: California amends SB 1047 with Anthropic advice", url: "https://techcrunch.com/2024/08/15/california-weakens-bill-to-prevent-ai-disasters-before-final-vote-taking-advice-from-anthropic/" },
        { label: "TechCrunch: SB 1047 heading to Newsom", url: "https://techcrunch.com/2024/09/02/governor-newsom-must-weigh-the-future-of-californias-ai-industry-with-sb-1047/" }
      ]
    },
    {
      id: "aw-2024-07-24-claudebot-ifixit",
      date: "2024-07-24",
      type: "privacy",
      status: "Documented by site operators",
      title: "iFixit exposes Anthropic's ClaudeBot hitting its servers nearly 1 million times in 24 hours",
      summary: "iFixit CEO Kyle Wiens publicly called out Anthropic after discovering its ClaudeBot crawler hit iFixit's servers nearly one million times in a single day despite explicit terms of service barring AI training, tying up DevOps infrastructure. Anthropic defended the crawler by pointing site operators to robots.txt opt-outs, fueling broader publisher backlash over aggressive default scraping.",
      tags: ["ClaudeBot", "iFixit", "Kyle Wiens", "scraping", "robots.txt"],
      links: [
        { label: "404 Media investigation", url: "https://www.404media.co/anthropic-ai-scraper-hits-ifixits-website-a-million-times-in-a-day/" }
      ]
    },
    {
      id: "aw-2023-10-18-concord-music-lawsuit",
      date: "2023-10-18",
      type: "legal",
      status: "Active litigation",
      title: "Universal Music Group, Concord Music, and ABKCO sue Anthropic over mass copyrighted song lyrics",
      summary: "Major music publishers including Universal Music Publishing Group, Concord Music Group, and ABKCO filed federal copyright infringement claims accusing Anthropic of scraping and reproducing roughly 500 copyrighted song lyrics verbatim through Claude without permission. Anthropic later agreed to interim output guardrails in 2025 while litigation continued and expanded into a separate $3B piracy suit in January 2026.",
      tags: ["Universal Music", "Concord Music", "ABKCO", "lyrics", "copyright"],
      links: [
        { label: "GWU Law case summary", url: "https://blogs.law.gwu.edu/mcir/case/concord-music-group-et-al-v-anthropic-pbc/" },
        { label: "Canadian Lawyer guardrails update", url: "https://www.canadianlawyermag.com/news/international/ai-company-anthropic-agrees-to-chatbot-guardrails-in-lyrics-lawsuit/390493" }
      ]
    }
  ]
};
