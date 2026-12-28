import EducAntayClient from "./educantay-client";

// The interactive root serves a versioned application shell. Avoid cached HTML
// pointing to old download code after deploying a new version.
export const dynamic = "force-dynamic";
export const revalidate = 0;

export default function Page() {
 return <EducAntayClient/>;
}
