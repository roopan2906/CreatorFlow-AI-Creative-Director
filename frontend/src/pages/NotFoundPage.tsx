import { Link } from "react-router-dom";
import { Compass } from "lucide-react";
import { Button, EmptyState } from "../components/common";

export function NotFoundPage() {
  return (
    <div className="mx-auto max-w-3xl px-5 py-20">
      <EmptyState
        icon={Compass}
        title="Page not found"
        description="This workspace route does not exist. Return to your creative director to continue."
        action={
          <Link to="/">
            <Button>Back to CreatorFlow</Button>
          </Link>
        }
      />
    </div>
  );
}
