
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { createClient } from "@/lib/supabase";
import {
  Zap,
  ArrowLeft,
  Bike,
  User,
  UserPlus,
  Check,
  X
} from "lucide-react";

type Profile = {
  id: string;
  username: string | null;
  display_name: string | null;
  bio: string | null;
  avatar_url: string | null;
};

type Scooter = {
  id: string;
  brand: string;
  model: string;
  power: string | null;
  max_speed: string | null;
  photo_url: string | null;
  is_primary: boolean;
};

type Friendship = {
  id: string;
  status: string;
  direction: "sent" | "received";
};

export default function PublicProfile() {
  const params = useParams();
  const id = params.id as string;

  const [profile, setProfile] = useState<Profile | null>(null);
  const [scooters, setScooters] = useState<Scooter[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [friendship, setFriendship] = useState<Friendship | null>(null);
  const [friendLoading, setFriendLoading] = useState(false);
  const [friendMessage, setFriendMessage] = useState("");

  useEffect(() => {
    async function chargerProfil() {
      const supabase = createClient();

      if (!supabase || !id) {
        setError("Impossible de charger le profil.");
        setLoading(false);
        return;
      }

      const { data: authData } = await supabase.auth.getUser();
      const user = authData.user;

      if (user) {
        setCurrentUserId(user.id);
      }

      const { data: profil, error: profilError } = await supabase
        .from("profiles")
        .select("id, username, display_name, bio, avatar_url")
        .eq("id", id)
        .maybeSingle();

      if (profilError || !profil) {
        console.error("Erreur profil Supabase :", profilError);
        setError(
          profilError
            ? `Erreur Supabase : ${profilError.message}`
            : "Aucun profil trouvé pour cet identifiant."
        );
        setLoading(false);
        return;
      }

      const { data: garage, error: garageError } = await supabase
        .from("scooters")
        .select("id, brand, model, power, max_speed, photo_url, is_primary")
        .eq("user_id", id)
        .order("created_at", { ascending: false });

      if (garageError) {
        setError("Impossible de charger le garage de ce membre.");
        setLoading(false);
        return;
      }

      setProfile(profil);
      setScooters(garage || []);

      if (user && user.id !== id) {
        const { data: outgoing } = await supabase
          .from("friendships")
          .select("id, status")
          .eq("requester_id", user.id)
          .eq("addressee_id", id)
          .maybeSingle();

        const { data: incoming } = await supabase
          .from("friendships")
          .select("id, status")
          .eq("requester_id", id)
          .eq("addressee_id", user.id)
          .maybeSingle();

        if (outgoing) {
          setFriendship({
            ...outgoing,
            direction: "sent"
          });
        } else if (incoming) {
          setFriendship({
            ...incoming,
            direction: "received"
          });
        }
      }

      setLoading(false);
    }

    chargerProfil();
  }, [id]);

  async function envoyerDemande() {
    const supabase = createClient();

    if (!supabase) return;

    setFriendLoading(true);
    setFriendMessage("");

    const { data: authData } = await supabase.auth.getUser();
    const user = authData.user;

    if (!user) {
      setFriendMessage("Connecte-toi pour ajouter ce membre en ami.");
      setFriendLoading(false);
      return;
    }

    const { data, error } = await supabase
      .from("friendships")
      .insert({
        requester_id: user.id,
        addressee_id: id
      })
      .select("id, status")
      .single();

    if (error) {
      setFriendMessage("Impossible d'envoyer la demande : " + error.message);
      setFriendLoading(false);
      return;
    }

    setFriendship({
      ...data,
      direction: "sent"
    });

    const { error: notificationError } = await supabase
      .from("notifications")
      .insert({
        user_id: id,
        actor_id: user.id,
        type: "friend_request",
        title: "Nouvelle demande d'ami",
        message: "Un rider souhaite t'ajouter à ses amis.",
        link: `/membre/${user.id}`
      });

    if (notificationError) {
      setFriendMessage(
        "Demande envoyée, mais la notification n'a pas pu être créée : " +
        notificationError.message
      );
    } else {
      setFriendMessage("Demande d'ami envoyée !");
    }

    setFriendLoading(false);
  }

  async function repondreDemande(status: "accepted" | "rejected") {
    const supabase = createClient();

    if (!supabase || !friendship) return;

    setFriendLoading(true);
    setFriendMessage("");

    const { data: authData } = await supabase.auth.getUser();
    const user = authData.user;

    if (!user) {
      setFriendMessage("Tu dois être connecté pour répondre.");
      setFriendLoading(false);
      return;
    }

    const { error } = await supabase
      .from("friendships")
      .update({
        status,
        updated_at: new Date().toISOString()
      })
      .eq("id", friendship.id);

    if (error) {
      setFriendMessage("Impossible de répondre : " + error.message);
      setFriendLoading(false);
      return;
    }

    setFriendship({
      ...friendship,
      status
    });

    if (status === "accepted" && friendship.direction === "received") {
      const { error: notificationError } = await supabase
        .from("notifications")
        .insert({
          user_id: id,
          actor_id: user.id,
          type: "friend_request",
          title: "Demande d'ami acceptée",
          message: "Ta demande d'ami a été acceptée !",
          link: `/membre/${user.id}`
        });

      if (notificationError) {
        setFriendMessage(
          "Vous êtes maintenant amis, mais la notification n'a pas pu être créée."
        );
      } else {
        setFriendMessage("Vous êtes maintenant amis !");
      }
    } else {
      setFriendMessage("Demande refusée.");
    }

    setFriendLoading(false);
  }

  return (
    <main>
      <header className="topbar">
        <Link href="/" className="brand">
          <span className="brand-mark"><Zap size={20} /></span>
          RIDING <b>FRIENDS</b>
        </Link>

        <Link href="/espace-membre" className="button button-outline small">
          <ArrowLeft size={15} /> Retour
        </Link>
      </header>

      <section className="simple-page">
        {loading ? (
          <p>Chargement du profil...</p>
        ) : error ? (
          <div className="panel"><p>{error}</p></div>
        ) : profile ? (
          <>
            <div className="section-kicker">PROFIL RIDING FRIENDS</div>

            <div className="panel">
              {profile.avatar_url ? (
                <img
                  src={profile.avatar_url}
                  alt="Photo de profil"
                  style={{
                    width: 130,
                    height: 130,
                    objectFit: "cover",
                    borderRadius: "50%",
                    margin: "0 auto 18px",
                    display: "block",
                    border: "3px solid #39ff14"
                  }}
                />
              ) : (
                <User size={38} />
              )}

              <h1>{profile.display_name || profile.username || "Rider"}</h1>
              <p>@{profile.username || "rider"}</p>
              <p>{profile.bio || "Ce rider n'a pas encore ajouté de présentation."}</p>

              {currentUserId && currentUserId !== id && (
                <div style={{ marginTop: 20 }}>
                  {!friendship ? (
                    <button
                      className="button"
                      onClick={envoyerDemande}
                      disabled={friendLoading}
                    >
                      <UserPlus size={17} />
                      {friendLoading ? "Envoi..." : "Ajouter aux amis"}
                    </button>
                  ) : friendship.status === "accepted" ? (
                    <button className="button button-outline" disabled>
                      <Check size={17} /> Vous êtes amis
                    </button>
                  ) : friendship.status === "pending" &&
                    friendship.direction === "sent" ? (
                    <button className="button button-outline" disabled>
                      Demande envoyée
                    </button>
                  ) : friendship.status === "pending" &&
                    friendship.direction === "received" ? (
                    <div style={{
                      display: "flex",
                      gap: 10,
                      justifyContent: "center",
                      flexWrap: "wrap"
                    }}>
                      <button
                        className="button"
                        onClick={() => repondreDemande("accepted")}
                        disabled={friendLoading}
                      >
                        <Check size={17} /> Accepter
                      </button>

                      <button
                        className="button button-outline"
                        onClick={() => repondreDemande("rejected")}
                        disabled={friendLoading}
                      >
                        <X size={17} /> Refuser
                      </button>
                    </div>
                  ) : (
                    <button className="button button-outline" disabled>
                      Demande refusée
                    </button>
                  )}

                  {friendMessage && (
                    <p style={{ marginTop: 12 }}>{friendMessage}</p>
                  )}
                </div>
              )}

              {!currentUserId && (
                <p style={{ marginTop: 20 }}>
                  <Link href="/connexion">Connecte-toi</Link> pour ajouter ce rider en ami.
                </p>
              )}
            </div>

            <div style={{ marginTop: 28 }}>
              <h2><Bike size={22} /> Son garage</h2>

              {scooters.length === 0 ? (
                <div className="panel">
                  <p>Ce membre n'a pas encore ajouté de trottinette.</p>
                </div>
              ) : (
                <div className="features-grid">
                  {scooters.map((scooter) => (
                    <article className="panel" key={scooter.id}>
                      {scooter.photo_url && (
                        <img
                          src={scooter.photo_url}
                          alt={`${scooter.brand} ${scooter.model}`}
                          style={{
                            width: "100%",
                            height: 190,
                            objectFit: "cover",
                            borderRadius: 12,
                            marginBottom: 15
                          }}
                        />
                      )}

                      <h2>{scooter.brand} {scooter.model}</h2>
                      {scooter.power && <p>Puissance : {scooter.power}</p>}
                      {scooter.max_speed && <p>Vitesse : {scooter.max_speed}</p>}
                      {scooter.is_primary && <p>⭐ Trottinette principale</p>}
                    </article>
                  ))}
                </div>
              )}
            </div>
          </>
        ) : null}
      </section>
    </main>
  );
}
