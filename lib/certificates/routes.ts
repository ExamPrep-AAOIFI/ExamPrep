/** Certificate URLs. */
export const certificateRoutes = {
  /** The student's own certificate (protected). */
  mine: "/profile/certificate",
  /** Public verification. */
  verify: (id: string) => `/certificates/${encodeURIComponent(id)}`,
  /** The PDF of the student's own certificate. */
  pdf: "/profile/certificate/pdf",
};
