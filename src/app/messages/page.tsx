
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase";
import {
  MessageCircle,
  ArrowLeft,
  User,
  Send,
  Loader2,
  Users,
  Plus,
  UsersRound,
  X
} from "lucide-react";

type Profile = {
  id: string;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
};

type Conversation = {
  id: string;
  isGroup: boolean;
  name: string;
  friend: Profile | null;
  lastMessage: string;
  lastDate: string;
};

export default function MessagesPage() {
  const router = useRouter();

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [amis, setAmis] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [ouverture, setOuverture] = useState<string | null>(null);
  const [message, setMessage] = useState("");

  const [creationGroupe, setCreationGroupe] = useState(false);
  const [nomGroupe, setNomGroupe] = useState("");
  const [membresSelectionnes, setMembresSelectionnes] = useState<string[]>([]);
  const [creationEnCours, setCreationEnCours] = useState(false);

  async function chargerMessages() {
    const supabase = createClient();

    if (!supabase) {
      setMessage("Connexion à la base de données impossible.");
      setLoading(false);
      return;
    }

    const { data: authData } = await supabase.auth.getUser();
    const user = authData.user;

    if (!user) {
      setMessage("Connecte-toi pour accéder à ta messagerie.");
      setLoading(false);
      return;
    }

    const userId = user.id;

    const { data: friendships, error: friendshipError } = await supabase
      .from("friendships")
      .select("requester_id, addressee_id")
      .eq("status", "accepted")
      .or(`requester_id.eq.${userId},addressee_id.eq.${userId}`);

    if (friendshipError) {
      setMessage("Impossible de charger tes amis : " + friendshipError.message);
      setLoading(false);
      return;
    }

    const friendIds = Array.from(
      new Set(
        (friendships || []).map((friendship) =>
          friendship.requester_id === userId
            ? friendship.addressee_id
            : friendship.requester_id
        )
      )
    );

    let profilsAmis: Profile[] = [];

    if (friendIds.length > 0) {
      const { data: profiles, error } = await supabase
        .from("profiles")
        .select("id, username, display_name, avatar_url")
        .in("id", friendIds);

      if (error) {
        setMessage("Impossible de charger les profils de tes amis.");
        setLoading(false);
        return;
      }

      profilsAmis = profiles || [];
    }

    setAmis(profilsAmis);

    const { data: memberships, error: membershipError } = await supabase
      .from("conversation_members")
      .select("conversation_id")
      .eq("user_id", userId);

    if (membershipError) {
      setMessage("Impossible de charger tes conversations : " + membershipError.message);
      setLoading(false);
      return;
    }

    const conversationIds = Array.from(
      new Set((memberships || []).map((item) => item.conversation_id))
    );

    if (conversationIds.length === 0) {
      setConversations([]);
      setLoading(false);
      return;
    }

    const { data: conversationData, error: conversationError } = await supabase
      .from("conversations")
      .select("id, is_group, name")
      .in("id", conversationIds);

    if (conversationError) {
      setMessage("Impossible de charger les informations des conversations.");
      setLoading(false);
      return;
    }

    const { data: members, error: membersError } = await supabase
      .from("conversation_members")
      .select("conversation_id, user_id")
      .in("conversation_id", conversationIds);

    if (membersError) {
      setMessage("Impossible de charger les participants.");
      setLoading(false);
      return;
    }

    const otherIds = Array.from(
      new Set(
        (members || [])
          .filter((item) => item.user_id !== userId)
          .map((item) => item.user_id)
      )
    );

    let profilsParticipants: Profile[] = [];

    if (otherIds.length > 0) {
      const { data: profiles, error: profilesError } = await supabase
        .from("profiles")
        .select("id, username, display_name, avatar_url")
        .in("id", otherIds);

      if (profilesError) {
        setMessage("Impossible de charger les profils des participants.");
        setLoading(false);
        return;
      }

      profilsParticipants = profiles || [];
    }

    const liste: Conversation[] = [];

    for (const conversation of conversationData || []) {
      const participants = (members || []).filter(
        (item) => item.conversation_id === conversation.id
      );

      const participant = participants.find(
        (item) => item.user_id !== userId
      );

      const friend = participant
        ? profilsParticipants.find((profile) => profile.id === participant.user_id) || null
        : null;

      if (!conversation.is_group && !friend) continue;

      const { data: lastMessages } = await supabase
        .from("messages")
        .select("content, created_at")
        .eq("conversation_id", conversation.id)
        .order("created_at", { ascending: false })
        .limit(1);

      liste.push({
        id: conversation.id,
        isGroup: !!conversation.is_group,
        name: conversation.name || "Groupe sans nom",
        friend,
        lastMessage: lastMessages?.[0]?.content || "Nouvelle conversation",
        lastDate: lastMessages?.[0]?.created_at || ""
      });
    }

    liste.sort((a, b) => {
      return (
        new Date(b.lastDate || 0).getTime() -
        new Date(a.lastDate || 0).getTime()
      );
    });

    setConversations(liste);
    setLoading(false);
  }

  useEffect(() => {
    chargerMessages();
  }, []);

  async function ouvrirConversation(friendId: string) {
    const supabase = createClient();

    if (!supabase) return;

    setOuverture(friendId);
    setMessage("");

    const { data, error } = await supabase.rpc(
      "create_conversation_with_friend",
      { p_friend_id: friendId }
    );

    if (error || !data) {
      setMessage(
        "Impossible d'ouvrir la conversation : " +
        (error?.message || "Erreur inconnue.")
      );
      setOuverture(null);
      return;
    }

    router.push(`/messages/${data}`);
  }

  function nom(profile: Profile) {
    return profile.display_name || profile.username || "Rider";
  }

  function changerSelection(id: string) {
    setMembresSelectionnes((anciens) =>
      anciens.includes(id)
        ? anciens.filter((membre) => membre !== id)
        : [...anciens, id]
    );
  }

  async function creerGroupe() {
    const supabase = createClient();

    if (!supabase) {
      setMessage("Connexion à la base de données impossible.");
      return;
    }

    if (nomGroupe.trim().length < 2) {
      setMessage("Le nom du groupe doit contenir au moins 2 caractères.");
      return;
    }

    if (membresSelectionnes.length < 1) {
      setMessage("Sélectionne au moins un ami pour créer ton groupe.");
      return;
    }

    setCreationEnCours(true);
    setMessage("");

    const { data, error } = await supabase.rpc(
      "create_group_conversation",
      {
        p_name: nomGroupe.trim(),
        p_member_ids: membresSelectionnes
      }
    );

    if (error || !data) {
      setMessage(
        "Impossible de créer le groupe : " +
        (error?.message || "Erreur inconnue.")
      );
      setCreationEnCours(false);
      return;
    }

    router.push(`/messages/${data}`);
  }

  return (
    <main>
      <header className="topbar">
        <Link href="/" className="brand">
          <span className="brand-mark">⚡</span>
          RIDING <b>FRIENDS</b>
        </Link>

        <Link href="/espace-membre" className="button button-outline small">
          <ArrowLeft size={15} /> Retour
        </Link>
      </header>

      <section className="simple-page">
        <div className="section-kicker">TON RÉSEAU RIDING FRIENDS</div>

        <h1>
          <MessageCircle size={30} /> Messagerie
        </h1>

        <p>Discute avec les riders de ton réseau.</p>

        {message && (
          <div className="panel" style={{ marginTop: 18 }}>
            <p>{message}</p>
          </div>
        )}

        <section style={{ marginTop: 30 }}>
          <div style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 12,
            flexWrap: "wrap"
          }}>
            <h2>Mes conversations ({conversations.length})</h2>

            <button
              className="button"
              onClick={() => {
                setCreationGroupe(!creationGroupe);
                setMessage("");
              }}
            >
              {creationGroupe ? <X size={17} /> : <Plus size={17} />}
              {creationGroupe ? "Fermer" : "Créer un groupe"}
            </button>
          </div>

          {creationGroupe && (
            <div className="panel" style={{ marginTop: 18 }}>
              <h2>
                <UsersRound size={23} /> Nouveau groupe
              </h2>

              <p>Choisis un nom pour ton groupe.</p>

              <input
                type="text"
                value={nomGroupe}
                onChange={(e) => setNomGroupe(e.target.value)}
                placeholder="Exemple : Balade du dimanche"
                maxLength={60}
                style={{
                  width: "100%",
                  padding: 12,
                  marginTop: 10,
                  marginBottom: 20,
                  borderRadius: 8
                }}
              />

              <h3>Choisis les amis à ajouter</h3>

              {amis.length === 0 ? (
                <p>Tu n'as pas encore d'amis à ajouter.</p>
              ) : (
                <div style={{
                  display: "grid",
                  gap: 10,
                  marginTop: 14
                }}>
                  {amis.map((ami) => (
                    <label
                      key={ami.id}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 12,
                        padding: 10,
                        border: "1px solid #444",
                        borderRadius: 10,
                        cursor: "pointer"
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={membresSelectionnes.includes(ami.id)}
                        onChange={() => changerSelection(ami.id)}
                      />

                      {ami.avatar_url ? (
                        <img
                          src={ami.avatar_url}
                          alt=""
                          style={{
                            width: 40,
                            height: 40,
                            borderRadius: "50%",
                            objectFit: "cover"
                          }}
                        />
                      ) : (
                        <User size={28} />
                      )}

                      <span>{nom(ami)}</span>
                    </label>
                  ))}
                </div>
              )}

              <p style={{ marginTop: 15 }}>
                {membresSelectionnes.length} ami(s) sélectionné(s)
              </p>

              <button
                className="button"
                onClick={creerGroupe}
                disabled={creationEnCours || amis.length === 0}
                style={{ marginTop: 10 }}
              >
                {creationEnCours ? (
                  <Loader2 size={17} />
                ) : (
                  <Users size={17} />
                )}
                {creationEnCours ? "Création..." : "Créer le groupe"}
              </button>
            </div>
          )}

          {loading ? (
            <p>Chargement de ta messagerie...</p>
          ) : conversations.length === 0 ? (
            <div className="panel" style={{ marginTop: 15 }}>
              <p>Tu n'as pas encore de conversation.</p>
              <p>Choisis un ami ou crée un groupe pour commencer à discuter.</p>
            </div>
          ) : (
            <div className="features-grid" style={{ marginTop: 15 }}>
              {conversations.map((conversation) => (
                <Link
                  href={`/messages/${conversation.id}`}
                  key={conversation.id}
                  className="panel"
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 14,
                    textDecoration: "none"
                  }}
                >
                  {conversation.isGroup ? (
                    <UsersRound size={38} />
                  ) : conversation.friend?.avatar_url ? (
                    <img
                      src={conversation.friend.avatar_url}
                      alt=""
                      style={{
                        width: 54,
                        height: 54,
                        borderRadius: "50%",
                        objectFit: "cover"
                      }}
                    />
                  ) : (
                    <User size={35} />
                  )}

                  <div style={{ flex: 1, minWidth: 0 }}>
                    <h3>
                      {conversation.isGroup
                        ? conversation.name
                        : conversation.friend
                          ? nom(conversation.friend)
                          : "Conversation"}
                    </h3>

                    <p style={{
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap"
                    }}>
                      {conversation.lastMessage}
                    </p>

                    {conversation.isGroup && (
                      <small>Discussion de groupe</small>
                    )}

                    {conversation.lastDate && (
                      <small style={{ display: "block" }}>
                        {new Date(conversation.lastDate).toLocaleString("fr-FR")}
                      </small>
                    )}
                  </div>

                  <MessageCircle size={21} />
                </Link>
              ))}
            </div>
          )}
        </section>

        {!loading && (
          <section style={{ marginTop: 35 }}>
            <h2>Écrire à un ami</h2>

            {amis.length === 0 ? (
              <div className="panel">
                <p>Tu n'as pas encore d'amis avec qui discuter.</p>
                <Link href="/membres" className="button">
                  Trouver des riders
                </Link>
              </div>
            ) : (
              <div className="features-grid">
                {amis.map((ami) => (
                  <article
                    className="panel"
                    key={ami.id}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 12,
                      flexWrap: "wrap"
                    }}
                  >
                    {ami.avatar_url ? (
                      <img
                        src={ami.avatar_url}
                        alt=""
                        style={{
                          width: 48,
                          height: 48,
                          borderRadius: "50%",
                          objectFit: "cover"
                        }}
                      />
                    ) : (
                      <User size={32} />
                    )}

                    <div style={{ flex: 1, minWidth: 100 }}>
                      <h3>{nom(ami)}</h3>
                      <small>@{ami.username || "rider"}</small>
                    </div>

                    <button
                      className="button"
                      disabled={ouverture === ami.id}
                      onClick={() => ouvrirConversation(ami.id)}
                    >
                      {ouverture === ami.id ? (
                        <Loader2 size={16} />
                      ) : (
                        <Send size={16} />
                      )}
                      Écrire
                    </button>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}
      </section>
    </main>
  );
}
