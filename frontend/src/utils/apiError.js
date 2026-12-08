/**
 * Extract a user-friendly error message from an Axios error response.
 */
export function getApiErrorMessage(error, fallback = 'An unexpected error occurred') {
  return (
    error?.response?.data?.message ||
    error?.response?.data?.errors?.[0]?.msg ||
    fallback
  );
}
