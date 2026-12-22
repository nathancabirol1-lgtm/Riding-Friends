
"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase";
import {
  ArrowLeft,
  UserRound,
  Save,
  Zap,
  Camera,
  MapPin,
  Eye,
  EyeOff,
} from "lucide-react";

export default function Profil() {
  const [pseudo, setPseudo] = useState("");
  const [bio, setBio] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [showNearby, setShowNearby] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    async function chargerProfil() {
      const supabase = createClient();
      if (!supabase) return;

      const { data: auth } = await supabase.auth.getUser();

      if (!auth.user) {
        window.location.href = "/connexion";
        return;
      }

      const { data } = await supabase
        .from("profiles")
        .select("username, display_name, bio, avatar_url, show_nearby")
        .eq("id", auth.user.id)
        .single();

      if (data) {
        setPseudo(data.username || "");
        setBio(data.bio || "");
        setAvatarUrl(data.avatar_url || "");
        setShowNearby(data.show_nearby === true);
      }
    }

    chargerProfil();
  }, []);

  async function enregistrer(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setMessage("");

    const supabase = createClient();

    if (!supabase) {
      setMessage("Connexion à Supabase indisponible.");
      setBusy(false);
      return;
    }

    const { data: auth } = await supabase.auth.getUser();

    if (!auth.user) {
      window.location.href = "/connexion";
      setBusy(false);
      return;
    }

    let nouvellePhoto = avatarUrl;

    if (photo) {
      const extension = photo.name.split(".").pop()?.toLowerCase() || "jpg";
      const chemin = `${auth.user.id}/${Date.now()}.${extension}`;

      const { error: uploadError } = await supabase.storage
        .from("profile-photos")
        .upload(chemin, photo, {
          upsert: true,
          contentType: photo.type,
        });

      if (uploadError) {
        setMessage("Erreur lors de l'envoi : " + uploadError.message);
        setBusy(false);
        return;
      }

      const { data: urlData } = supabase.storage
        .from("profile-photos")
        .getPublicUrl(chemin);

      nouvellePhoto = urlData.publicUrl;
    }

    const { error } = await supabase
      .from("profiles")
      .update({
        username: pseudo,
        display_name: pseudo,
        bio: bio,
        avatar_url: nouvellePhoto,
        show_nearby: showNearby,
      })
      .eq("id", auth.user.id);

    if (error) {
      setMessage("Erreur : " + error.message);
      setBusy(false);
      return;
    }

    if (!showNearby) {
      const { error: locationError } = await supabase
        .from("rider_locations")
        .delete()
        .eq("user_id", auth.user.id);

      if (locationError) {
        setMessage(
          "Profil enregistré, mais la suppression de ta position a échoué : " +
          locationError.message
        );
        setBusy(false);
        return;
      }
    }

    setAvatarUrl(nouvellePhoto);
    setPhoto(null);
    setMessage("Profil enregistré avec succès !");
    setBusy(false);
  }

  return (
    <main>
      <header className="topbar">
        <Link href="/espace-membre" className="brand">
          <span className="brand-mark"><Zap size={20} /></span>
          RIDING <b>FRIENDS</b>
        </Link>
        <Link href="/espace-membre" className="button button-outline small">
          <ArrowLeft size={15} /> Retour
        </Link>
      </header>

      <section className="simple-page">
        <div className="section-kicker">TON IDENTITÉ DE RIDER</div>
        <h1>Mon <span>profil.</span></h1>
        <p>Présente-toi aux autres membres de Riding Friends.</p>

        <form className="panel" onSubmit={enregistrer}>
          <div className="form-grid">

            <div className="field full">
              <Camera size={18} />
              <strong>Ma photo de profil</strong>

              <div style={{ margin: "15px 0" }}>
                {photo ? (
                  <img
                    src={URL.createObjectURL(photo)}
                    alt="Aperçu de la photo"
                    style={{
                      width: 120,
                      height: 120,
                      borderRadius: "50%",
                      objectFit: "cover",
                    }}
                  />
                ) : avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt="Photo de profil"
                    style={{
                      width: 120,
                      height: 120,
                      borderRadius: "50%",
                      objectFit: "cover",
                    }}
                  />
                ) : (
                  <div
                    style={{
                      width: 120,
                      height: 120,
                      borderRadius: "50%",
                      background: "#222",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <UserRound size={45} />
                  </div>
                )}
              </div>

              <input
                type="file"
                accept="image/*"
                onChange={(e) => {
                  const fichier = e.target.files?.[0] || null;

                  if (fichier && fichier.size > 5 * 1024 * 1024) {
                    setMessage("La photo ne doit pas dépasser 5 Mo.");
                    e.target.value = "";
                    return;
                  }

                  setPhoto(fichier);
                  setMessage("");
                }}
              />
              <p>Image JPG, PNG ou WebP. Maximum 5 Mo.</p>
            </div>

            <label className="field full">
              <UserRound size={18} /> Ton pseudo
              <input
                value={pseudo}
                onChange={(e) => setPseudo(e.target.value)}
                required
                minLength={2}
                placeholder="Ton pseudo"
              />
            </label>

            <label className="field full">
              Ma biographie
              <textarea
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                rows={5}
                maxLength={300}
                placeholder="Parle un peu de toi et de ta passion..."
              />
            </label>

            <div className="field full">
              <MapPin size={18} />
              <strong>Ma présence sur la carte</strong>

              <label style={{
                display: "flex",
                alignItems: "center",
                gap: 12,
                marginTop: 12,
                cursor: "pointer"
              }}>
                <input
                  type="checkbox"
                  checked={showNearby}
                  onChange={(e) => setShowNearby(e.target.checked)}
                  style={{ width: 20, height: 20 }}
                />
                {showNearby ? (
                  <>
                    <Eye size={18} />
                    Présence visible
                  </>
                ) : (
                  <>
                    <EyeOff size={18} />
                    Présence masquée
                  </>
                )}
              </label>

              <p>
                {showNearby
                  ? "Tu autorises ta présence sur la carte. Tu devras également activer ta localisation depuis la carte pour apparaître."
                  : "Ta position sera supprimée de la carte lorsque tu enregistreras ce choix."}
              </p>
            </div>

          </div>

          <button className="button button-green" disabled={busy}>
            <Save size={16} />
            {busy ? "Enregistrement..." : "Enregistrer mon profil"}
          </button>

          {message && <p className="notice">{message}</p>}
        </form>
      </section>
    </main>
  );
}
