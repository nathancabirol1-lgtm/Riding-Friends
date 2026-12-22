
"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Users, MapPin, Plus, MessageCircle, LogOut } from "lucide-react";
import { createClient } from "@/lib/supabase";

type Group = {
  id: string;
  creator_id: string;
  name: string;
  city: string | null;
  description: string | null;
  created_at: string;
};

type Membership = {
  id: string;
  group_id: string;
  user_id: string;
  status: string;
};

type Profile = {
  id: string;
  username: string | null;
  display_name: string | null;
};

export default function GroupesCommunautaires() {
  const supabase = createClient();

  const [userId, setUserId] = useState("");
  const [groups, setGroups] = useState<Group[]>([]);
  const [memberships, setMemberships] = useState<Membership[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [description, setDescription] = useState("");

  const [selectedGroup, setSelectedGroup] = useState<Group | null>(null);
  const [groupMessages, setGroupMessages] = useState<Record<string, string>>({});
  const [groupPosts, setGroupPosts] = useState<any[]>([]);

  const charger = useCallback(async () => {
    if (!supabase) {
      setError("Connexion Supabase indisponible.");
      setLoading(false);
      return;
    }

    const { data: userData } = await supabase.auth.getUser();
    const currentUser = userData.user?.id || "";
    setUserId(currentUser);

    const { data: groupData, error: groupError } = await supabase
      .from("community_groups")
      .select("*")
      .order("created_at", { ascending: false });

    if (groupError) {
      setError(groupError.message);
      setLoading(false);
      return;
    }

    const groupList = (groupData || []) as Group[];
    setGroups(groupList);

    if (groupList.length > 0) {
      const ids = groupList.map((g) => g.id);

      const { data: memberData, error: memberError } = await supabase
        .from("community_group_members")
        .select("*")
        .in("group_id", ids);

      if (memberError) {
        setError(memberError.message);
      }

      const memberList = (memberData || []) as Membership[];
      setMemberships(memberList);

      const userIds = Array.from(
        new Set([
          ...groupList.map((g) => g.creator_id),
          ...memberList.map((m) => m.user_id),
        ])
      );

      if (userIds.length > 0) {
        const { data: profileData } = await supabase
          .from("profiles")
          .select("id, username, display_name")
          .in("id", userIds);

        setProfiles((profileData || []) as Profile[]);
      }
    } else {
      setMemberships([]);
      setProfiles([]);
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    charger();
  }, [charger]);

  function nomMembre(id: string) {
    const profile = profiles.find((p) => p.id === id);
    return profile?.display_name || profile?.username || "Membre";
  }

  async function creerGroupe(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!supabase || !userId) {
      setError("Connecte-toi pour créer un groupe.");
      return;
    }

    setSending(true);
    setError("");
    setMessage("");

    const { error: createError } = await supabase
      .from("community_groups")
      .insert({
        creator_id: userId,
        name: name.trim(),
        city: city.trim(),
        description: description.trim(),
      });

    if (createError) {
      setError("Impossible de créer le groupe : " + createError.message);
      setSending(false);
      return;
    }

    setName("");
    setCity("");
    setDescription("");
    setMessage("Ton groupe a été créé !");
    await charger();
    setSending(false);
  }

  async function rejoindre(groupe: Group) {
    if (!supabase || !userId) {
      setError("Connecte-toi pour rejoindre un groupe.");
      return;
    }

    setError("");
    setMessage("");

    const existing = memberships.find(
      (m) => m.group_id === groupe.id && m.user_id === userId
    );

    if (existing) {
      setError("Tu as déjà envoyé une demande pour ce groupe.");
      return;
    }

    const { error: joinError } = await supabase
      .from("community_group_members")
      .insert({
        group_id: groupe.id,
        user_id: userId,
        status: "pending",
      });

    if (joinError) {
      setError("Impossible d'envoyer la demande : " + joinError.message);
      return;
    }

    setMessage("Ta demande d'adhésion a été envoyée !");
    await charger();
  }

  async function repondreDemande(member: Membership, accepter: boolean) {
    if (!supabase) return;

    const { error: responseError } = await supabase
      .from("community_group_members")
      .update({ status: accepter ? "accepted" : "rejected" })
      .eq("id", member.id);

    if (responseError) {
      setError("Impossible de traiter la demande : " + responseError.message);
      return;
    }

    setMessage(accepter ? "Demande acceptée !" : "Demande refusée.");
    await charger();
  }

  async function quitter(groupe: Group) {
    if (!supabase || !userId) return;

    if (!window.confirm("Veux-tu quitter ce groupe ?")) return;

    const { error: leaveError } = await supabase
      .from("community_group_members")
      .delete()
      .eq("group_id", groupe.id)
      .eq("user_id", userId);

    if (leaveError) {
      setError("Impossible de quitter le groupe : " + leaveError.message);
      return;
    }

    setMessage("Tu as quitté le groupe.");
    if (selectedGroup?.id === groupe.id) {
      setSelectedGroup(null);
    }
    await charger();
  }

  async function ouvrirDiscussions(groupe: Group) {
    if (!supabase) return;

    setSelectedGroup(groupe);
    setError("");

    const { data, error: postError } = await supabase
      .from("community_group_posts")
      .select("*")
      .eq("group_id", groupe.id)
      .order("created_at", { ascending: true });

    if (postError) {
      setError("Impossible de charger les discussions : " + postError.message);
      return;
    }

    setGroupPosts(data || []);
  }

  async function envoyerMessage(groupe: Group) {
    if (!supabase || !userId) return;

    const content = (groupMessages[groupe.id] || "").trim();
    if (!content) return;

    const { error: sendError } = await supabase
      .from("community_group_posts")
      .insert({
        group_id: groupe.id,
        user_id: userId,
        content,
      });

    if (sendError) {
      setError("Impossible d'envoyer le message : " + sendError.message);
      return;
    }

    setGroupMessages((old) => ({ ...old, [groupe.id]: "" }));
    await ouvrirDiscussions(groupe);
  }

  return (
    <main>
      <header className="topbar">
        <Link href="/" className="brand">
          ⚡ RIDING <b>FRIENDS</b>
        </Link>
        <Link href="/communaute" className="button button-outline small">
          Communauté
        </Link>
      </header>

      <section className="simple-page">
        <div className="section-kicker">ENSEMBLE SUR LA ROUTE</div>
        <h1>
          Les <span>groupes.</span>
        </h1>
        <p>
          Rejoins des conducteurs qui partagent ta ville, ta marque ou tes
          passions.
        </p>

        {error && <div className="notice">{error}</div>}
        {message && <div className="notice">{message}</div>}

        <form className="panel" onSubmit={creerGroupe}>
          <h3><Plus size={19} /> Créer un groupe</h3>

          <div className="form-grid">
            <label className="field">
              Nom du groupe
              <input
                required
                minLength={2}
                maxLength={60}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex. Riders de Bordeaux"
              />
            </label>

            <label className="field">
              Ville ou secteur
              <input
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Ex. Bordeaux"
              />
            </label>

            <label className="field full">
              Description
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Présente ton groupe et ses objectifs..."
              />
            </label>
          </div>

          <button className="button button-green" disabled={sending}>
            {sending ? "Création..." : "Créer mon groupe"}
          </button>
        </form>

        <section style={{ marginTop: 35 }}>
          <h2>Découvrir les groupes</h2>

          {loading && <p>Chargement...</p>}

          {!loading && groups.length === 0 && (
            <div className="panel">
              Aucun groupe pour le moment. Crée le premier !
            </div>
          )}

          <div style={{ display: "grid", gap: 18, marginTop: 20 }}>
            {groups.map((groupe) => {
              const membres = memberships.filter(
                (m) => m.group_id === groupe.id && m.status === "accepted"
              );

              const demandes = memberships.filter(
                (m) => m.group_id === groupe.id && m.status === "pending"
              );

              const statut = memberships.find(
                (m) => m.group_id === groupe.id && m.user_id === userId
              );

              const estCreateur = groupe.creator_id === userId;

              return (
                <article className="panel" key={groupe.id}>
                  <div className="section-kicker">GROUPE COMMUNAUTAIRE</div>
                  <h3>{groupe.name}</h3>

                  {groupe.city && (
                    <p><MapPin size={16} /> {groupe.city}</p>
                  )}

                  {groupe.description && <p>{groupe.description}</p>}

                  <p>
                    <Users size={16} /> {membres.length} membre(s)
                  </p>

                  <p>
                    Créé par : <b>{nomMembre(groupe.creator_id)}</b>
                  </p>

                  {estCreateur && demandes.length > 0 && (
                    <div style={{ marginTop: 15 }}>
                      <b>Demandes d'adhésion ({demandes.length})</b>

                      {demandes.map((demande) => (
                        <div
                          key={demande.id}
                          style={{
                            display: "flex",
                            gap: 10,
                            alignItems: "center",
                            flexWrap: "wrap",
                            marginTop: 10,
                          }}
                        >
                          <span>{nomMembre(demande.user_id)}</span>
                          <button
                            className="button button-green small"
                            onClick={() => repondreDemande(demande, true)}
                          >
                            Accepter
                          </button>
                          <button
                            className="button button-outline small"
                            onClick={() => repondreDemande(demande, false)}
                          >
                            Refuser
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  <div
                    style={{
                      display: "flex",
                      gap: 10,
                      flexWrap: "wrap",
                      marginTop: 18,
                    }}
                  >
                    {statut?.status === "accepted" && (
                      <>
                        <button
                          className="button button-green"
                          onClick={() => ouvrirDiscussions(groupe)}
                        >
                          <MessageCircle size={17} /> Discussions
                        </button>

                        {!estCreateur && (
                          <button
                            className="button button-outline"
                            onClick={() => quitter(groupe)}
                          >
                            <LogOut size={17} /> Quitter le groupe
                          </button>
                        )}
                      </>
                    )}

                    {!statut && !estCreateur && (
                      <button
                        className="button button-green"
                        onClick={() => rejoindre(groupe)}
                        disabled={!userId}
                      >
                        Demander à rejoindre
                      </button>
                    )}

                    {statut?.status === "pending" && (
                      <span className="pill">Demande en attente</span>
                    )}

                    {statut?.status === "rejected" && (
                      <span className="pill">Demande refusée</span>
                    )}

                    {estCreateur && (
                      <button
                        className="button button-green"
                        onClick={() => ouvrirDiscussions(groupe)}
                      >
                        <MessageCircle size={17} /> Discussions
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {selectedGroup && (
          <section className="panel" style={{ marginTop: 35 }}>
            <h2>{selectedGroup.name}</h2>
            <p>Discussion du groupe</p>

            <button
              className="button button-outline small"
              onClick={() => setSelectedGroup(null)}
            >
              Fermer les discussions
            </button>

            <div style={{ display: "grid", gap: 12, marginTop: 20 }}>
              {groupPosts.length === 0 && (
                <p>Aucun message. Lance la première discussion !</p>
              )}

              {groupPosts.map((post) => (
                <div
                  key={post.id}
                  style={{
                    padding: 12,
                    background: "#151d18",
                    borderRadius: 10,
                  }}
                >
                  <b>{nomMembre(post.user_id)}</b>
                  <p>{post.content}</p>
                  <small>
                    {new Date(post.created_at).toLocaleString("fr-FR")}
                  </small>
                </div>
              ))}
            </div>

            <div style={{ display: "flex", gap: 10, marginTop: 18 }}>
              <input
                value={groupMessages[selectedGroup.id] || ""}
                onChange={(e) =>
                  setGroupMessages((old) => ({
                    ...old,
                    [selectedGroup.id]: e.target.value,
                  }))
                }
                placeholder="Écris un message..."
                style={{ flex: 1, minWidth: 0 }}
              />

              <button
                className="button button-green"
                onClick={() => envoyerMessage(selectedGroup)}
              >
                Envoyer
              </button>
            </div>
          </section>
        )}
      </section>
    </main>
  );
}
