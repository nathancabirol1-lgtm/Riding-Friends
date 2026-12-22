
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase";
import { ArrowLeft, Users, Check, X, User } from "lucide-react";

type Profile = {
  id: string;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
};

type Friendship = {
  id: string;
  requester_id: string;
  addressee_id: string;
  status: string;
};

type FriendItem = {
  friendshipId: string;
  profile: Profile;
};

export default function AmisPage() {
  const [amis, setAmis] = useState<FriendItem[]>([]);
  const [recues, setRecues] = useState<FriendItem[]>([]);
  const [envoyees, setEnvoyees] = useState<FriendItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [message, setMessage] = useState("");

  async function chargerAmis() {
    setLoading(true);
    setMessage("");

    const supabase = createClient();

    if (!supabase) {
      setMessage("Connexion à la base de données impossible.");
      setLoading(false);
      return;
    }

    const { data: authData } = await supabase.auth.getUser();
    const user = authData.user;

    if (!user) {
      setMessage("Connecte-toi pour consulter tes amis.");
      setAmis([]);
      setRecues([]);
      setEnvoyees([]);
      setLoading(false);
      return;
    }

    const userId = user.id;

    const [outgoing, incoming] = await Promise.all([
      supabase
        .from("friendships")
        .select("id, requester_id, addressee_id, status")
        .eq("requester_id", userId),

      supabase
        .from("friendships")
        .select("id, requester_id, addressee_id, status")
        .eq("addressee_id", userId)
    ]);

    if (outgoing.error || incoming.error) {
      setMessage(
        "Impossible de charger les demandes : " +
        (outgoing.error?.message || incoming.error?.message)
      );
      setLoading(false);
      return;
    }

    const demandes: Friendship[] = [
      ...(outgoing.data || []),
      ...(incoming.data || [])
    ];

    const ids = Array.from(
      new Set(
        demandes.map((demande) =>
          demande.requester_id === userId
            ? demande.addressee_id
            : demande.requester_id
        )
      )
    );

    if (ids.length === 0) {
      setAmis([]);
      setRecues([]);
      setEnvoyees([]);
      setLoading(false);
      return;
    }

    const { data: profils, error: profilsError } = await supabase
      .from("profiles")
      .select("id, username, display_name, avatar_url")
      .in("id", ids);

    if (profilsError) {
      setMessage("Impossible de charger les profils des membres.");
      setLoading(false);
      return;
    }

    const listeProfils = profils || [];

    function creerListe(
      liste: Friendship[],
      statut: string,
      direction: "sent" | "received" | "any"
    ): FriendItem[] {
      return liste
        .filter((demande) => {
          if (demande.status !== statut) return false;

          if (direction === "sent") {
            return demande.requester_id === userId;
          }

          if (direction === "received") {
            return demande.addressee_id === userId;
          }

          return true;
        })
        .map((demande) => {
          const autreId =
            demande.requester_id === userId
              ? demande.addressee_id
              : demande.requester_id;

          const profil = listeProfils.find((p) => p.id === autreId);

          if (!profil) return null;

          return {
            friendshipId: demande.id,
            profile: profil
          };
        })
        .filter((item): item is FriendItem => item !== null);
    }

    setAmis(creerListe(demandes, "accepted", "any"));
    setRecues(creerListe(demandes, "pending", "received"));
    setEnvoyees(creerListe(demandes, "pending", "sent"));

    setLoading(false);
  }

  useEffect(() => {
    chargerAmis();
  }, []);

  async function repondre(
    friendshipId: string,
    status: "accepted" | "rejected",
    requesterId: string
  ) {
    const supabase = createClient();

    if (!supabase) return;

    setActionLoading(friendshipId);
    setMessage("");

    const { data: authData } = await supabase.auth.getUser();

    if (!authData.user) {
      setMessage("Tu dois être connecté pour répondre.");
      setActionLoading(null);
      return;
    }

    const userId = authData.user.id;

    const { error } = await supabase
      .from("friendships")
      .update({
        status,
        updated_at: new Date().toISOString()
      })
      .eq("id", friendshipId);

    if (error) {
      setMessage("Erreur : " + error.message);
      setActionLoading(null);
      return;
    }

    if (status === "accepted") {
      const { error: notificationError } = await supabase
        .from("notifications")
        .insert({
          user_id: requesterId,
          actor_id: userId,
          type: "friend_request",
          title: "Demande d'ami acceptée",
          message: "Ta demande d'ami a été acceptée !",
          link: `/membre/${userId}`
        });

      if (notificationError) {
        setMessage(
          "Demande acceptée, mais la notification n'a pas pu être créée : " +
          notificationError.message
        );
      } else {
        setMessage("Demande acceptée ! Une notification a été envoyée.");
      }
    } else {
      setMessage("Demande refusée.");
    }

    await chargerAmis();
    setActionLoading(null);
  }

  function CarteMembre({ item }: { item: FriendItem }) {
    const nom =
      item.profile.display_name ||
      item.profile.username ||
      "Rider";

    return (
      <article
        className="panel"
        style={{
          display: "flex",
          alignItems: "center",
          gap: 14,
          flexWrap: "wrap"
        }}
      >
        {item.profile.avatar_url ? (
          <img
            src={item.profile.avatar_url}
            alt={`Photo de ${nom}`}
            style={{
              width: 58,
              height: 58,
              borderRadius: "50%",
              objectFit: "cover"
            }}
          />
        ) : (
          <User size={38} />
        )}

        <div style={{ flex: 1, minWidth: 120 }}>
          <h3>{nom}</h3>
          <p>@{item.profile.username || "rider"}</p>
          <Link
            href={`/membre/${item.profile.id}`}
            className="button button-outline small"
          >
            Voir le profil
          </Link>
        </div>
      </article>
    );
  }

  return (
    <main>
      <header className="topbar">
        <Link href="/" className="brand">
          <span className="brand-mark">⚡</span>
          RIDING <b>FRIENDS</b>
        </Link>

        <Link
          href="/espace-membre"
          className="button button-outline small"
        >
          <ArrowLeft size={15} /> Retour
        </Link>
      </header>

      <section className="simple-page">
        <div className="section-kicker">TON RÉSEAU RIDING FRIENDS</div>
        <h1><Users size={30} /> Mes amis</h1>
        <p>Retrouve les riders de ton réseau.</p>

        {message && (
          <div className="panel" style={{ marginTop: 18 }}>
            <p>{message}</p>
          </div>
        )}

        {loading ? (
          <p>Chargement de tes amis...</p>
        ) : (
          <>
            <section style={{ marginTop: 30 }}>
              <h2>Demandes reçues ({recues.length})</h2>

              {recues.length === 0 ? (
                <div className="panel">
                  <p>Tu n'as pas de demande d'ami en attente.</p>
                </div>
              ) : (
                <div className="features-grid">
                  {recues.map((item) => (
                    <article className="panel" key={item.friendshipId}>
                      <CarteMembre item={item} />

                      <div style={{ display: "flex", gap: 10, marginTop: 12 }}>
                        <button
                          className="button"
                          disabled={actionLoading === item.friendshipId}
                          onClick={() =>
                            repondre(
                              item.friendshipId,
                              "accepted",
                              item.profile.id
                            )
                          }
                        >
                          <Check size={16} /> Accepter
                        </button>

                        <button
                          className="button button-outline"
                          disabled={actionLoading === item.friendshipId}
                          onClick={() =>
                            repondre(
                              item.friendshipId,
                              "rejected",
                              item.profile.id
                            )
                          }
                        >
                          <X size={16} /> Refuser
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>

            <section style={{ marginTop: 30 }}>
              <h2>Mes amis ({amis.length})</h2>

              {amis.length === 0 ? (
                <div className="panel">
                  <p>Tu n'as pas encore d'amis. Pars à la rencontre des riders !</p>
                </div>
              ) : (
                <div className="features-grid">
                  {amis.map((item) => (
                    <CarteMembre key={item.friendshipId} item={item} />
                  ))}
                </div>
              )}
            </section>

            <section style={{ marginTop: 30 }}>
              <h2>Demandes envoyées ({envoyees.length})</h2>

              {envoyees.length === 0 ? (
                <div className="panel">
                  <p>Tu n'as pas de demande envoyée en attente.</p>
                </div>
              ) : (
                <div className="features-grid">
                  {envoyees.map((item) => (
                    <article className="panel" key={item.friendshipId}>
                      <CarteMembre item={item} />
                      <p style={{ marginTop: 10 }}>
                        ⏳ En attente de réponse
                      </p>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </section>
    </main>
  );
}
