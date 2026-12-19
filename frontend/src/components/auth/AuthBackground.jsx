// Lightweight layered mint-green curves along the right and bottom edges
export function AuthBackground() {
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden bg-surface" aria-hidden="true">
      <svg
        className="absolute inset-0 h-full w-full"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMaxYMax slice"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M1080 900C1150 760 1235 640 1340 490C1385 426 1418 330 1440 240V900H1080Z"
          fill="#F0F8F4"
        />
        <path
          d="M840 900C980 815 1130 745 1275 635C1345 582 1402 515 1440 445V900H840Z"
          fill="#D5EDE2"
          fillOpacity="0.48"
        />
        <path
          d="M460 900C680 858 890 835 1105 765C1245 720 1358 658 1440 590V900H460Z"
          fill="#D5EDE2"
          fillOpacity="0.34"
        />
        <path
          d="M1195 0C1255 120 1345 200 1440 250V0H1195Z"
          fill="#F0F8F4"
          fillOpacity="0.7"
        />
      </svg>
    </div>
  );
}
