// Scenic milestones are evenly spaced in score meters. Physics continues
// to use the original world units and does not depend on these intervals.
export const ZONE_SPAN_METERS=400;
export const DEEP_SPACE_METERS=11*ZONE_SPAN_METERS;
export const FINAL_ASCENT_METERS=14*ZONE_SPAN_METERS;
export const ANDROMEDA_RIFT_METERS=6200;
export const LAST_ORBIT_METERS=6750;
export const HOME_STAR_METERS=7000;

// Skill pacing is independent of scenic stage boundaries.
export const SKILL_UNLOCK_METERS={wall:400,hold:900,air:1500,dive:2100,kick:2700} as const;

// Original 7,000m summit becomes the entrance to the final stretch.
export const STELLAR_START_METERS=7000;
export const MAGNETAR_METERS=8000;
export const EVENT_HORIZON_METERS=8800;
export const WHITE_HOLE_METERS=9800;
export const STELLAR_SUMMIT_METERS=10000;
