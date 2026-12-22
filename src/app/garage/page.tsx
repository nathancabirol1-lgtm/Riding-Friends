"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase";
import {
  ArrowLeft, Bike, Plus, Trash2, Star, Zap, Camera
} from "lucide-react";

type Scooter = {
  id: string;
  user_id: string;
  brand: string;
  model: string;
  power: string | null;
  max_speed: string | null;
  photo_url: string | null;
  is_primary: boolean;
};

export default function Garage() {
  const [scooters, setScooters] = useState<Scooter[]>([]);
  const [brand, setBrand] = useState("");
  const [model, setModel] = useState("");
  const [power, setPower] = useState("");
  const [speed, setSpeed] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function chargerGarage() {
    const supabase = createClient();
    if (!supabase) return;

    const { data: auth } = await supabase.auth.getUser();

    if (!auth.user) {
      window.location.href = "/connexion";
      return;
    }

    const { data, error } = await supabase
      .from("scooters")
      .select("*")
      .eq("user_id", auth.user.id)
      .order("created_at", { ascending: false });

    if (error) {
      setMessage(error.message);
      return;
    }

    setScooters(data || []);
  }

  useEffect(() => {
    chargerGarage();
  }, []);

  async function ajouter(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setMessage("");

    const supabase = createClient();
    if (!supabase) {
      setMessage("Connexion Supabase indisponible.");
      setBusy(false);
      return;
    }

    const { data: auth } = await supabase.auth.getUser();

    if (!auth.user) {
      window.location.href = "/connexion";
      return;
    }

    const { error } = await supabase.from("scooters").insert({
      user_id: auth.user.id,
      brand,
      model,
      power: power || null,
      max_speed: speed || null,
      is_primary: scooters.length === 0,
    });

    setBusy(false);

    if (error) {
      setMessage(error.message);
      return;
    }

    setBrand("");
    setModel("");
    setPower("");
    setSpeed("");
    setMessage("Trottinette ajoutée au garage !");
    await chargerGarage();
  }

  async function ajouterPhoto(scooter: Scooter, file: File) {
    const supabase = createClient();
    if (!supabase) return;

    setMessage("");

    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) return;

    if (!file.type.startsWith("image/")) {
      setMessage("Choisis un fichier image.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setMessage("La photo ne doit pas dépasser 5 Mo.");
      return;
    }

    setBusy(true);

    const chemin = `${auth.user.id}/${scooter.id}-${Date.now()}`;

    const { error: uploadError } = await supabase.storage
      .from("scooter-photos")
      .upload(chemin, file);

    if (uploadError) {
      setMessage(uploadError.message);
      setBusy(false);
      return;
    }

    const { data: urlData } = supabase.storage
      .from("scooter-photos")
      .getPublicUrl(chemin);

    const { error } = await supabase
      .from("scooters")
      .update({ photo_url: urlData.publicUrl })
      .eq("id", scooter.id)
      .eq("user_id", auth.user.id);

    setBusy(false);

    if (error) {
      setMessage(error.message);
      return;
    }

    setMessage("Photo ajoutée avec succès !");
    await chargerGarage();
  }

  async function supprimer(id: string) {
    const supabase = createClient();
    if (!supabase) return;

    const { error } = await supabase
      .from("scooters")
      .delete()
      .eq("id", id);

    if (error) {
      setMessage(error.message);
      return;
    }

    setMessage("Trottinette supprimée.");
    await chargerGarage();
  }

  async function principale(id: string) {
    const supabase = createClient();
    if (!supabase) return;

    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) return;

    const { error: resetError } = await supabase
      .from("scooters")
      .update({ is_primary: false })
      .eq("user_id", auth.user.id);

    if (resetError) {
      setMessage(resetError.message);
      return;
    }

    const { error } = await supabase
      .from("scooters")
      .update({ is_primary: true })
      .eq("id", id)
      .eq("user_id", auth.user.id);

    if (error) {
      setMessage(error.message);
      return;
    }

    setMessage("Trottinette principale modifiée.");
    await chargerGarage();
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
        <div className="section-kicker">TON GARAGE PERSONNEL</div>
        <h1>Mon <span>garage.</span></h1>
        <p>Présente les trottinettes avec lesquelles tu roules.</p>

        <form className="panel" onSubmit={ajouter}>
          <h2><Plus size={19} /> Ajouter une trottinette</h2>

          <div className="form-grid">
            <label className="field">
              Marque
              <input value={brand} onChange={(e) => setBrand(e.target.value)}
                required placeholder="Ex. Dualtron" />
            </label>

            <label className="field">
              Modèle
              <input value={model} onChange={(e) => setModel(e.target.value)}
                required placeholder="Ex. Thunder" />
            </label>

            <label className="field">
              Puissance
              <input value={power} onChange={(e) => setPower(e.target.value)}
                placeholder="Ex. 5400 W" />
            </label>

            <label className="field">
              Vitesse maximale
              <input value={speed} onChange={(e) => setSpeed(e.target.value)}
                placeholder="Ex. 80 km/h" />
            </label>
          </div>

          <button className="button button-green" disabled={busy}>
            <Plus size={16} />
            {busy ? "Ajout..." : "Ajouter au garage"}
          </button>
        </form>

        {message && <p className="notice">{message}</p>}

        <div style={{ marginTop: 28 }}>
          <h2>Mes trottinettes ({scooters.length})</h2>

          {scooters.length === 0 ? (
            <div className="panel">
              <Bike size={30} />
              <p>Ton garage est vide. Ajoute ta première trottinette !</p>
            </div>
          ) : (
            <div className="features-grid">
              {scooters.map((scooter) => (
                <article className="panel" key={scooter.id}>
                  {scooter.photo_url ? (
                    <img
                      src={scooter.photo_url}
                      alt={`${scooter.brand} ${scooter.model}`}
                      style={{
                        width: "100%",
                        height: 190,
                        objectFit: "cover",
                        borderRadius: 12,
                        marginBottom: 15,
                      }}
                    />
                  ) : (
                    <Bike size={35} />
                  )}

                  <h2>{scooter.brand} {scooter.model}</h2>

                  {scooter.power && <p>Puissance : {scooter.power}</p>}
                  {scooter.max_speed && <p>Vitesse : {scooter.max_speed}</p>}

                  <label className="button button-outline small">
                    <Camera size={15} /> Ajouter une photo
                    <input
                      type="file"
                      accept="image/*"
                      hidden
                      disabled={busy}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) ajouterPhoto(scooter, file);
                        e.target.value = "";
                      }}
                    />
                  </label>

                  {scooter.is_primary && (
                    <p><Star size={15} /> Trottinette principale</p>
                  )}

                  {!scooter.is_primary && (
                    <button className="button button-outline small"
                      onClick={() => principale(scooter.id)}>
                      Choisir comme principale
                    </button>
                  )}

                  <button className="button button-outline small"
                    onClick={() => supprimer(scooter.id)}>
                    <Trash2 size={15} /> Supprimer
                  </button>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
    </main>
  );
}