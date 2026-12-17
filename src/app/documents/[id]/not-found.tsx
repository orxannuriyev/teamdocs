import { MissingPage } from "@/components/missing-page";

export default function DocumentNotFound() {
  return (
    <MissingPage
      title="Document not found"
      message="It may have been deleted, or it hasn't been shared with the account you're signed in with."
    />
  );
}
