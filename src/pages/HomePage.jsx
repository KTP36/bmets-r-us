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
        <a
          href="https://www.reddit.com/user/Ktp_36/comments/1ywmymi/fellow_biomeds_what_would_you_want_in_a_virtual/"
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => trackSiteEvent?.("virtual_hospital_preview_click", {
            source: "homepage_virtual_hospital",
            target_url: "https://www.reddit.com/user/Ktp_36/comments/1ywmymi/fellow_biomeds_what_would_you_want_in_a_virtual/",
          })}
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            boxSizing: "border-box",
            minHeight: 44,
            maxWidth: "100%",
            marginTop: 18,
            padding: "12px 18px",
            borderRadius: 12,
            background: "#fff",
            color: "#12355b",
            fontWeight: 800,
            fontSize: 15,
            textDecoration: "none",
            textAlign: "center",
          }}
        >
          <span aria-hidden="true">▶</span> Watch the preview on Reddit
        </a>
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
