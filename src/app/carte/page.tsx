
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import maplibregl from "maplibre-gl";
import { createClient } from "@/lib/supabase";
import { MapPin, LocateFixed, Users, ShieldCheck } from "lucide-react";

type RiderLocation = {
  user_id: string;
  latitude: number;
  longitude: number;
};

type RiderProfile = {
  id: string;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
};

type Scooter = {
  user_id: string;
  brand: string;
  model: string;
};

type RiderOnMap = {
  profile: RiderProfile;
  location: RiderLocation;
  scooters: Scooter[];
};

export default function Carte() {
  const mapContainer = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);

  const [riders, setRiders] = useState<RiderOnMap[]>([]);
  const [userId, setUserId] = useState("");
  const [enabled, setEnabled] = useState(false);
  const [brandFilter, setBrandFilter] = useState("Toutes les marques");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [mapReady, setMapReady] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  const brands = useMemo(() => {
    const values = riders.flatMap((rider) =>
      rider.scooters.map((scooter) => scooter.brand)
    );
    return ["Toutes les marques", ...Array.from(new Set(values)).sort()];
  }, [riders]);

  const filteredRiders = useMemo(() => {
    if (brandFilter === "Toutes les marques") return riders;

    return riders.filter((rider) =>
      rider.scooters.some((scooter) => scooter.brand === brandFilter)
    );
  }, [riders, brandFilter]);

  async function loadRiders() {
    const supabase = createClient();

    if (!supabase) {
      setError("Connexion à Supabase indisponible.");
      setLoading(false);
      return;
    }

    const { data: userData } = await supabase.auth.getUser();
    const currentUserId = userData.user?.id;

    if (!currentUserId) {
      setError("Connecte-toi pour voir les riders qui partagent leur position.");
      setLoading(false);
      return;
    }

    setUserId(currentUserId);

    const [
      { data: locations, error: locationError },
      { data: profiles, error: profileError },
      { data: scooters }
    ] = await Promise.all([
      supabase
        .from("rider_locations")
        .select("user_id, latitude, longitude"),
      supabase
        .from("profiles")
        .select("id, username, display_name, avatar_url"),
      supabase
        .from("scooters")
        .select("user_id, brand, model")
    ]);

    if (locationError || profileError) {
      setError("Impossible de charger les riders. Vérifie ta connexion.");
      setLoading(false);
      return;
    }

    const profileList = (profiles || []) as RiderProfile[];
    const locationList = (locations || []) as RiderLocation[];
    const scooterList = (scooters || []) as Scooter[];

    const results: RiderOnMap[] = locationList
      .map((location) => {
        const profile = profileList.find(
          (item) => item.id === location.user_id
        );

        if (!profile) return null;

        return {
          profile,
          location,
          scooters: scooterList.filter(
            (scooter) => scooter.user_id === location.user_id
          )
        };
      })
      .filter((item): item is RiderOnMap => item !== null);

    setRiders(results);
    setEnabled(locationList.some((item) => item.user_id === currentUserId));
    setLoading(false);
    setError("");
  }

  useEffect(() => {
    loadRiders();
  }, []);

  useEffect(() => {
    if (!mapContainer.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: mapContainer.current,
      style: "https://tiles.openfreemap.org/styles/liberty",
      center: [0, 20],
      zoom: 1.4,
      minZoom: 1,
      maxZoom: 18
    });

    map.addControl(
      new maplibregl.NavigationControl(),
      "top-right"
    );

    map.addControl(
      new maplibregl.ScaleControl(),
      "bottom-left"
    );

    map.on("load", () => setMapReady(true));

    mapRef.current = map;

    return () => {
      markersRef.current.forEach((marker) => marker.remove());
      markersRef.current = [];
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    markersRef.current.forEach((marker) => marker.remove());
    markersRef.current = [];

    filteredRiders.forEach((rider) => {
      const markerElement = document.createElement("button");
      markerElement.type = "button";
      markerElement.title =
        rider.profile.display_name || rider.profile.username || "Rider";

      markerElement.style.width = "20px";
      markerElement.style.height = "20px";
      markerElement.style.borderRadius = "50%";
      markerElement.style.background = "#42f58a";
      markerElement.style.border = "3px solid #ffffff";
      markerElement.style.boxShadow = "0 0 12px #42f58a";
      markerElement.style.cursor = "pointer";

      const popupContent = document.createElement("div");
      popupContent.style.color = "#172019";
      popupContent.style.minWidth = "150px";

      const name = document.createElement("strong");
      name.textContent =
        rider.profile.display_name ||
        rider.profile.username ||
        "Rider";

      const scooterText = document.createElement("p");
      scooterText.style.margin = "8px 0";
      scooterText.textContent = rider.scooters.length
        ? rider.scooters
            .map((scooter) => `${scooter.brand} ${scooter.model}`)
            .join(", ")
        : "Trottinette non renseignée";

      const profileLink = document.createElement("a");
      profileLink.href = `/membre/${rider.profile.id}`;
      profileLink.textContent = "Voir le profil";
      profileLink.style.color = "#138b4b";
      profileLink.style.fontWeight = "bold";

      popupContent.append(name, scooterText, profileLink);

      const popup = new maplibregl.Popup({
        offset: 18,
        closeButton: true
      }).setDOMContent(popupContent);

      const marker = new maplibregl.Marker({
        element: markerElement
      })
        .setLngLat([
          Number(rider.location.longitude),
          Number(rider.location.latitude)
        ])
        .setPopup(popup)
        .addTo(map);

      markersRef.current.push(marker);
    });
  }, [filteredRiders, mapReady]);

  function togglePresence() {
    if (!userId) {
      setStatus("Connecte-toi pour gérer ta présence sur la carte.");
      return;
    }

    const supabase = createClient();
    if (!supabase) return;

    setSaving(true);
    setStatus("");

    if (enabled) {
      supabase
        .from("rider_locations")
        .delete()
        .eq("user_id", userId)
        .then(({ error }) => {
          setSaving(false);

          if (error) {
            setStatus("Impossible de désactiver ta présence.");
            return;
          }

          setEnabled(false);
          setStatus("Tu n'apparais plus sur la carte.");
          loadRiders();
        });

      return;
    }

    if (!navigator.geolocation) {
      setSaving(false);
      setStatus("La géolocalisation n'est pas disponible sur cet appareil.");
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { error } = await supabase
          .from("rider_locations")
          .upsert(
            {
              user_id: userId,
              latitude: position.coords.latitude,
              longitude: position.coords.longitude,
              updated_at: new Date().toISOString()
            },
            { onConflict: "user_id" }
          );

        setSaving(false);

        if (error) {
          setStatus("Impossible d'enregistrer ta position. Réessaie.");
          return;
        }

        setEnabled(true);
        setStatus("Ta présence est maintenant visible sur la carte.");
        await loadRiders();

        mapRef.current?.flyTo({
          center: [
            position.coords.longitude,
            position.coords.latitude
          ],
          zoom: 8,
          essential: true
        });
      },
      () => {
        setSaving(false);
        setStatus(
          "Position non obtenue. Autorise la géolocalisation dans ton navigateur."
        );
      },
      {
        enableHighAccuracy: true,
        timeout: 15000
      }
    );
  }

  return (
    <main className="simple-page">
      <div className="section-kicker">RIDING FRIENDS WORLDWIDE</div>

      <h1>
        La carte des <span>riders.</span>
      </h1>

      <p>
        Explore le monde, découvre les riders qui partagent leur position
        et rencontre de nouveaux passionnés.
      </p>

      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 15,
          alignItems: "center",
          justifyContent: "space-between",
          margin: "25px 0"
        }}
      >
        <label style={{ display: "flex", gap: 10, alignItems: "center" }}>
          <MapPin color="#42f58a" size={20} />
          <span>Filtrer par marque :</span>
          <select
            value={brandFilter}
            onChange={(event) => setBrandFilter(event.target.value)}
            style={{
              background: "#101612",
              color: "#f2f7f3",
              border: "1px solid #26332b",
              borderRadius: 8,
              padding: 10
            }}
          >
            {brands.map((brand) => (
              <option key={brand} value={brand}>
                {brand}
              </option>
            ))}
          </select>
        </label>

        <span style={{ color: "#9aa99f", fontSize: 13 }}>
          <Users size={15} style={{ verticalAlign: "middle" }} />{" "}
          {filteredRiders.length} rider(s) visible(s)
        </span>
      </div>

      <div
        ref={mapContainer}
        style={{
          width: "100%",
          height: 550,
          borderRadius: 16,
          overflow: "hidden",
          border: "1px solid #26332b",
          background: "#101612"
        }}
      />

      <section
        className="panel"
        style={{ marginTop: 25 }}
      >
        <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
          <ShieldCheck color="#42f58a" size={28} />
          <h2 style={{ margin: 0 }}>Ta présence sur la carte</h2>
        </div>

        <p style={{ color: "#9aa99f", fontSize: 13, lineHeight: 1.7 }}>
          Tu contrôles ton partage. Ta position n'est enregistrée
          que lorsque tu actives volontairement ta présence.
          Tu peux la désactiver à tout moment.
        </p>

        <button
          className="button button-green"
          onClick={togglePresence}
          disabled={saving || loading}
        >
          {saving
            ? "Enregistrement..."
            : enabled
              ? "Désactiver ma présence"
              : "Activer ma présence sur la carte"}
        </button>

        {status && (
          <p className="notice" style={{ marginTop: 15 }}>
            {status}
          </p>
        )}

        {error && (
          <p className="notice" style={{ marginTop: 15 }}>
            {error}
          </p>
        )}

        {loading && <p>Chargement des riders...</p>}
      </section>

      <p style={{ color: "#9aa99f", fontSize: 12, marginTop: 15 }}>
        <LocateFixed size={14} style={{ verticalAlign: "middle" }} />{" "}
        Les positions partagées sont affichées sur la carte mondiale.
      </p>

      <Link href="/espace-membre" className="button button-outline">
        Retour à mon espace
      </Link>
    </main>
  );
}
