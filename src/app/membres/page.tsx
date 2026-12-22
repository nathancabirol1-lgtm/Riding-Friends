
"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase";
import { Search, UserRound, Bike, Users } from "lucide-react";

type Rider = {
  id: string;
  username: string | null;
  display_name: string | null;
  bio: string | null;
  avatar_url: string | null;
  scooter_model: string | null;
};

export default function MembresPage() {
  const [riders, setRiders] = useState<Rider[]>([]);
  const [recherche, setRecherche] = useState("");
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState("");

  useEffect(() => {
    let actif = true;

    async function chargerRiders() {
      const supabase = createClient();

      if (!supabase) {
        if (actif) {
          setErreur("Connexion à la base de données indisponible.");
          setChargement(false);
        }
        return;
      }

      const { data, error } = await supabase
        .from("profiles")
        .select("id, username, display_name, bio, avatar_url, scooter_model")
        .order("created_at", { ascending: false });

      if (!actif) return;

      if (error) {
        setErreur("Impossible de charger les riders. Réessaie plus tard.");
      } else {
        const { data: userData } = await supabase.auth.getUser();
        const userId = userData.user?.id;

        setRiders(
          (data || []).filter((rider) => rider.id !== userId)
        );
      }

      setChargement(false);
    }

    chargerRiders();

    return () => {
      actif = false;
    };
  }, []);

  const ridersFiltres = useMemo(() => {
    const terme = recherche.trim().toLowerCase();

    if (!terme) return riders;

    return riders.filter((rider) =>
      [
        rider.username,
        rider.display_name,
        rider.scooter_model,
        rider.bio
      ]
        .filter(Boolean)
        .some((valeur) => valeur!.toLowerCase().includes(terme))
    );
  }, [riders, recherche]);

  return (
    <main className="simple-page">
      <div className="section-kicker">LA COMMUNAUTÉ RIDING FRIENDS</div>

      <h1>
        Trouve tes <span>riders.</span>
      </h1>

      <p>
        Découvre les autres passionnés de trottinettes électriques
        et rencontre de nouveaux compagnons de route.
      </p>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 12,
          marginTop: 30,
          padding: "14px 18px",
          background: "#101612",
          border: "1px solid #26332b",
          borderRadius: 12
        }}
      >
        <Search color="#42f58a" size={21} />
        <input
          type="search"
          value={recherche}
          onChange={(e) => setRecherche(e.target.value)}
          placeholder="Rechercher un pseudo, une trottinette..."
          style={{
            width: "100%",
            background: "transparent",
            border: "none",
            outline: "none",
            color: "#f2f7f3",
            fontSize: 14
          }}
        />
      </div>

      <div style={{ marginTop: 30 }}>
        {chargement ? (
          <p>Chargement des riders...</p>
        ) : erreur ? (
          <div className="notice">{erreur}</div>
        ) : ridersFiltres.length === 0 ? (
          <div className="panel" style={{ textAlign: "center" }}>
            <Users size={35} color="#42f58a" />
            <h2>
              {recherche
                ? "Aucun rider trouvé"
                : "Tu es parmi les premiers !"}
            </h2>
            <p>
              {recherche
                ? "Essaie avec un autre pseudo ou un autre modèle."
                : "Les autres membres apparaîtront ici dès leur inscription."}
            </p>
          </div>
        ) : (
          <>
            <p style={{ color: "#9aa99f", fontSize: 13 }}>
              {ridersFiltres.length} rider(s) trouvé(s)
            </p>

            <div className="cards">
              {ridersFiltres.map((rider) => (
                <article
                  key={rider.id}
                  className="mini-card"
                  style={{ marginTop: 0 }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 15
                    }}
                  >
                    {rider.avatar_url ? (
                      <img
                        src={rider.avatar_url}
                        alt=""
                        style={{
                          width: 65,
                          height: 65,
                          borderRadius: "50%",
                          objectFit: "cover",
                          border: "2px solid #42f58a"
                        }}
                      />
                    ) : (
                      <div
                        style={{
                          width: 65,
                          height: 65,
                          borderRadius: "50%",
                          display: "grid",
                          placeItems: "center",
                          background: "#183c27",
                          color: "#42f58a"
                        }}
                      >
                        <UserRound size={30} />
                      </div>
                    )}

                    <div>
                      <h3 style={{ margin: "0 0 5px" }}>
                        {rider.display_name || rider.username || "Rider"}
                      </h3>
                      <span style={{ color: "#9aa99f", fontSize: 12 }}>
                        @{rider.username || "rider"}
                      </span>
                    </div>
                  </div>

                  {rider.bio && (
                    <p style={{ marginTop: 16 }}>
                      {rider.bio}
                    </p>
                  )}

                  {rider.scooter_model && (
                    <p
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        color: "#42f58a"
                      }}
                    >
                      <Bike size={17} />
                      {rider.scooter_model}
                    </p>
                  )}

                  <Link
                    href={`/membre/${rider.id}`}
                    className="button button-green"
                    style={{
                      display: "flex",
                      marginTop: 18
                    }}
                  >
                    Voir le profil
                  </Link>
                </article>
              ))}
            </div>
          </>
        )}
      </div>
    </main>
  );
}
