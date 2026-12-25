import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { FlowShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { pageHead } from "@/lib/seo";
import { readCharacterDraft } from "@/lib/character-draft";
export const Route = createFileRoute("/characters/generating")({
  head: pageHead("Character Photo", "Review your reference photo before saving your character."),
  component: CharacterPhoto,
});
function CharacterPhoto() {
  const [photo, setPhoto] = useState("");
  useEffect(() => {
    setPhoto(readCharacterDraft().photo);
  }, []);
  return (
    <FlowShell title="Character Photo" backTo="/characters/style">
      <h1 className="mt-6 font-display text-2xl font-bold">Your reference photo</h1>
      <p className="mt-3 text-sm text-muted-foreground">
        Your uploaded photo is the character reference. No facial model or stylized image has been
        generated. fal.ai animates this photo and syncs the voice when you generate a video;
        selecting a style here does not transform the photo.
      </p>
      {photo && (
        <img
          src={photo}
          alt="Your character reference"
          className="mt-5 aspect-square w-full rounded-2xl object-cover"
        />
      )}
      <Link to={photo ? "/characters/preview" : "/characters/upload"} className="mt-5 block">
        <Button fullWidth>
          {photo ? "Review and name character" : "Upload a reference photo"}
        </Button>
      </Link>
    </FlowShell>
  );
}
