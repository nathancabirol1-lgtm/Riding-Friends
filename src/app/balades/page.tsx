
"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase";

type Ride = {
  id: string;
  organizer_id: string;
  name: string;
  city: string;
  ride_date: string;
  level: string;
  description: string | null;
  status: string;
  created_at: string;
};

type Participant = {
  ride_id: string;
  user_id: string;
};

type Profile = {
  id: string;
  username: string | null;
  display_name: string | null;
};

export default function Balades() {
  const [rides, setRides] = useState<Ride[]>([]);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [userId, setUserId] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [date, setDate] = useState("");
  const [level, setLevel] = useState("Ouvert à tous");
  const [description, setDescription] = useState("");

  const supabase = createClient();

  const chargerBalades = useCallback(async () => {
    if (!supabase) {
      setError("La connexion à Supabase est indisponible.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    const { data: userData } = await supabase.auth.getUser();
    const currentUserId = userData.user?.id || "";
    setUserId(currentUserId);

    const { data: ridesData, error: ridesError } = await supabase
      .from("ride_events")
      .select("*")
      .order("ride_date", { ascending: true });

    if (ridesError) {
      setError("Impossible de charger les balades : " + ridesError.message);
      setLoading(false);
      return;
    }

    const rideList = (ridesData || []) as Ride[];
    setRides(rideList);

    if (rideList.length > 0) {
      const rideIds = rideList.map((ride) => ride.id);

      const { data: participantsData } = await supabase
        .from("ride_event_participants")
        .select("ride_id, user_id")
        .in("ride_id", rideIds);

      setParticipants((participantsData || []) as Participant[]);

      const userIds = Array.from(
        new Set([
          ...rideList.map((ride) => ride.organizer_id),
          ...(participantsData || []).map((p) => p.user_id),
        ])
      );

      if (userIds.length > 0) {
        const { data: profilesData } = await supabase
          .from("profiles")
          .select("id, username, display_name")
          .in("id", userIds);

        setProfiles((profilesData || []) as Profile[]);
      }
    } else {
      setParticipants([]);
      setProfiles([]);
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    chargerBalades();
  }, [chargerBalades]);

  async function creerBalade(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!supabase) return;

    setError("");
    setMessage("");

    const { data: userData } = await supabase.auth.getUser();

    if (!userData.user) {
      setError("Tu dois être connecté pour proposer une balade.");
      return;
    }

    setSending(true);

    const { data, error: insertError } = await supabase
      .from("ride_events")
      .insert({
        organizer_id: userData.user.id,
        name: name.trim(),
        city: city.trim(),
        ride_date: date,
        level,
        description: description.trim(),
      })
      .select()
      .single();

    if (insertError) {
      setError("Impossible d'enregistrer la balade : " + insertError.message);
      setSending(false);
      return;
    }

    const { error: participantError } = await supabase
      .from("ride_event_participants")
      .insert({
        ride_id: data.id,
        user_id: userData.user.id,
      });

    if (participantError) {
      setError("Balade créée, mais inscription automatique impossible : " + participantError.message);
    } else {
      setMessage("Ta balade a bien été créée !");
    }

    setName("");
    setCity("");
    setDate("");
    setLevel("Ouvert à tous");
    setDescription("");

    await chargerBalades();
    setSending(false);
  }

  async function rejoindreBalade(rideId: string) {
    if (!supabase) return;

    setError("");
    setMessage("");

    if (!userId) {
      setError("Connecte-toi pour rejoindre une balade.");
      return;
    }

    const { error: joinError } = await supabase
      .from("ride_event_participants")
      .insert({
        ride_id: rideId,
        user_id: userId,
      });

    if (joinError) {
      setError(
        joinError.code === "23505"
          ? "Tu es déjà inscrit à cette balade."
          : "Impossible de rejoindre cette balade : " + joinError.message
      );
      return;
    }

    setMessage("Tu participes maintenant à cette balade !");
    await chargerBalades();
  }

  async function quitterBalade(rideId: string) {
    if (!supabase || !userId) return;

    setError("");
    setMessage("");

    const { error: leaveError } = await supabase
      .from("ride_event_participants")
      .delete()
      .eq("ride_id", rideId)
      .eq("user_id", userId);

    if (leaveError) {
      setError("Impossible de quitter cette balade : " + leaveError.message);
      return;
    }

    setMessage("Tu as quitté cette balade.");
    await chargerBalades();
  }

  async function annulerBalade(rideId: string) {
    if (!supabase) return;

    const confirmation = window.confirm(
      "Veux-tu vraiment annuler cette balade ?"
    );

    if (!confirmation) return;

    setError("");
    setMessage("");

    const { error: cancelError } = await supabase
      .from("ride_events")
      .update({ status: "cancelled" })
      .eq("id", rideId)
      .eq("organizer_id", userId);

    if (cancelError) {
      setError("Impossible d'annuler la balade : " + cancelError.message);
      return;
    }

    setMessage("La balade a été annulée.");
    await chargerBalades();
  }

  function nomMembre(id: string) {
    const profile = profiles.find((p) => p.id === id);
    return profile?.display_name || profile?.username || "Membre";
  }

  function dateFr(dateValue: string) {
    return new Date(dateValue + "T12:00:00").toLocaleDateString("fr-FR", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  }

  return (
    <main>
      <header className="topbar">
        <Link href="/" className="brand">
          ⚡ RIDING <b>FRIENDS</b>
        </Link>
        <Link href="/" className="button button-outline small">
          Accueil
        </Link>
      </header>

      <section className="simple-page">
        <div className="section-kicker">ON ROULE ENSEMBLE</div>

        <h1>
          Les <span>balades.</span>
        </h1>

        <p>
          Propose une sortie, fixe un rendez-vous et retrouve des conducteurs
          qui ont envie de partager la route.
        </p>

        <div className="notice">
          Les balades sont enregistrées dans Riding Friends. Les membres
          connectés peuvent consulter les sorties et s'y inscrire.
        </div>

        {error && <div className="notice">{error}</div>}
        {message && <div className="notice">{message}</div>}

        <form className="panel" onSubmit={creerBalade}>
          <h3>Préparer une balade</h3>

          <div className="form-grid">
            <label className="field">
              Nom de la sortie
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex. Balade du dimanche"
              />
            </label>

            <label className="field">
              Ville / secteur
              <input
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Ex. Bordeaux"
              />
            </label>

            <label className="field">
              Date
              <input
                type="date"
                required
                min={new Date().toISOString().split("T")[0]}
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </label>

            <label className="field">
              Niveau
              <select
                value={level}
                onChange={(e) => setLevel(e.target.value)}
              >
                <option>Ouvert à tous</option>
                <option>Débutant</option>
                <option>Intermédiaire</option>
                <option>Confirmé</option>
              </select>
            </label>

            <label className="field full">
              Description
              <textarea
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Lieu de rendez-vous, distance envisagée, rythme…"
              />
            </label>
          </div>

          <button className="button button-green" disabled={sending}>
            {sending ? "Enregistrement..." : "Enregistrer ma proposition"}
          </button>
        </form>

        <section style={{ marginTop: 40 }}>
          <h2>Les balades proposées</h2>

          {loading && <p>Chargement des balades...</p>}

          {!loading && rides.length === 0 && (
            <div className="panel">
              <p>
                Aucune balade proposée pour le moment. Sois le premier à
                organiser une sortie !
              </p>
            </div>
          )}

          <div style={{ display: "grid", gap: 18, marginTop: 20 }}>
            {rides.map((ride) => {
              const inscrits = participants.filter(
                (p) => p.ride_id === ride.id
              );

              const estInscrit = inscrits.some(
                (p) => p.user_id === userId
              );

              const estOrganisateur = ride.organizer_id === userId;
              const annulee = ride.status === "cancelled";

              return (
                <article className="panel" key={ride.id}>
                  <div className="section-kicker">
                    {annulee ? "BALADE ANNULÉE" : "SORTIE PROPOSÉE"}
                  </div>

                  <h3>{ride.name}</h3>

                  <p>
                    <b>Ville :</b> {ride.city}
                  </p>

                  <p>
                    <b>Date :</b> {dateFr(ride.ride_date)}
                  </p>

                  <p>
                    <b>Niveau :</b> {ride.level}
                  </p>

                  {ride.description && <p>{ride.description}</p>}

                  <p>
                    <b>Organisateur :</b> {nomMembre(ride.organizer_id)}
                  </p>

                  <p>
                    <b>Participants :</b> {inscrits.length}
                  </p>

                  <div style={{ marginTop: 12 }}>
                    <b>Liste des participants :</b>

                    {inscrits.length === 0 ? (
                      <p>Pas encore de participant.</p>
                    ) : (
                      <ul style={{ paddingLeft: 22 }}>
                        {inscrits.map((participant) => (
                          <li key={participant.user_id}>
                            {nomMembre(participant.user_id)}
                            {participant.user_id === userId ? " (toi)" : ""}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  {!annulee && (
                    <div
                      style={{
                        display: "flex",
                        gap: 10,
                        flexWrap: "wrap",
                        marginTop: 18,
                      }}
                    >
                      {!estOrganisateur &&
                        (estInscrit ? (
                          <button
                            className="button button-outline"
                            onClick={() => quitterBalade(ride.id)}
                          >
                            Quitter la balade
                          </button>
                        ) : (
                          <button
                            className="button button-green"
                            onClick={() => rejoindreBalade(ride.id)}
                            disabled={!userId}
                          >
                            Rejoindre la balade
                          </button>
                        ))}

                      {estOrganisateur && (
                        <button
                          className="button button-outline"
                          onClick={() => annulerBalade(ride.id)}
                        >
                          Annuler ma balade
                        </button>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      </section>
    </main>
  );
}
