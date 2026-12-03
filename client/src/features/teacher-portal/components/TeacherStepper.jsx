export default function TeacherStepper({ school, stats }) {
  const step1Done = Boolean(school);
  const step2Done = school?.spellingStatus === "verified";
  const total = stats?.total ?? 0;
  const reviewed = stats?.reviewed ?? 0;
  const step3Done = total > 0 && reviewed === total;

  let step2Desc = "Confirm name & spelling";
  if (step2Done) step2Desc = "School spelling confirmed";
  else if (school?.spellingStatus === "flagged") step2Desc = "Correction sent to Admin";

  return (
    <div className="stepper">
      <div className={`step-item ${step1Done ? "done" : "active"}`}>
        <div className="step-num">{step1Done ? "✓" : "1"}</div>
        <div>
          <div className="step-title">Assigned School</div>
          <div className="step-desc">{school ? school.name : "Loading school..."}</div>
        </div>
      </div>

      <div className={`step-item ${step2Done ? "done" : step1Done ? "active" : ""}`}>
        <div className="step-num">{step2Done ? "✓" : "2"}</div>
        <div>
          <div className="step-title">Verify School Spelling</div>
          <div className="step-desc">{step2Desc}</div>
        </div>
      </div>

      <div className={`step-item ${step3Done ? "done" : step2Done ? "active" : ""}`}>
        <div className="step-num">{step3Done ? "✓" : "3"}</div>
        <div>
          <div className="step-title">Verify &amp; Submit Students</div>
          <div className="step-desc">
            {reviewed} of {total} reviewed
          </div>
        </div>
      </div>
    </div>
  );
}
