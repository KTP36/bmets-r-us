import React from "react";
import AmazonBanner from "../components/AmazonBanner";
import CArmPartnerBanner from "../components/CArmPartnerBanner";
import FeaturedAcademiesSection from "../components/FeaturedAcademiesSection";
import HeroSection from "../components/HeroSection";
import QuickPracticeSection from "../components/QuickPracticeSection";

export default function HomePage({
  isSmallScreen,
  jumpToPracticeCategory,
  trackSiteEvent,
  showCarmPartner,
  currentStudyGearPick,
  currentStudyGearPickIndex,
  setCurrentStudyGearPickIndex,
  studyGearPicks,
  setMode,
  setSelectedSet,
  supportingContent,
}) {
  return (
    <>
      <HeroSection
        isSmallScreen={isSmallScreen}
        jumpToPracticeCategory={jumpToPracticeCategory}
        setMode={setMode}
        setSelectedSet={setSelectedSet}
      />

      {showCarmPartner && (
        <CArmPartnerBanner
          trackSiteEvent={trackSiteEvent}
          isSmallScreen={isSmallScreen}
        />
      )}

      <section
        id="virtual-hospital"
        aria-labelledby="virtual-hospital-heading"
        style={{
          boxSizing: "border-box",
          maxWidth: 1180,
          margin: "0 auto 20px",
          padding: isSmallScreen ? "22px 18px" : "28px 32px",
          borderRadius: 20,
          border: "1px solid #82c9e9",
          background: "linear-gradient(135deg, #12355b, #145a78)",
          color: "#fff",
          textAlign: "left",
        }}
      >
        <h2
          id="virtual-hospital-heading"
          style={{
            color: "#fff",
            fontSize: isSmallScreen ? 25 : 32,
            lineHeight: 1.2,
            margin: "0 0 10px",
          }}
        >
          MedSkillBuilder Virtual Hospital — Coming Soon
        </h2>
        <p style={{ color: "#e0f2fe", fontSize: isSmallScreen ? 15 : 17, lineHeight: 1.6, maxWidth: 850, margin: "0 0 15px" }}>
          Step inside an interactive 3D hospital and practice real-world clinical
          engineering skills. Designed for biomedical equipment technicians,
          clinical engineers, and students preparing for the field.
        </p>
        <ul style={{ display: "flex", flexWrap: "wrap", gap: "8px 24px", paddingLeft: 20, margin: "0 0 14px", color: "#fff", fontSize: 15, lineHeight: 1.5 }}>
          <li>Explore hospital departments</li>
          <li>Respond to simulated service calls</li>
          <li>Troubleshoot medical equipment</li>
        </ul>
        <p style={{ color: "#bae6fd", fontSize: 14, margin: 0 }}>
          Currently in development. Not yet available for public access.
        </p>
      </section>

      <FeaturedAcademiesSection
        isSmallScreen={isSmallScreen}
        trackSiteEvent={trackSiteEvent}
      />

      <QuickPracticeSection
        isSmallScreen={isSmallScreen}
        jumpToPracticeCategory={jumpToPracticeCategory}
        setMode={setMode}
        setSelectedSet={setSelectedSet}
        trackSiteEvent={trackSiteEvent}
      />
      <AmazonBanner
        currentStudyGearPick={currentStudyGearPick}
        currentStudyGearPickIndex={currentStudyGearPickIndex}
        setCurrentStudyGearPickIndex={setCurrentStudyGearPickIndex}
        studyGearPicks={studyGearPicks}
        trackSiteEvent={trackSiteEvent}
        isSmallScreen={isSmallScreen}
      />

      {supportingContent}
    </>
  );
}
