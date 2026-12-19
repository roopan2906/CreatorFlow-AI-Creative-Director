function App() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#111113] px-6 py-16 text-zinc-100">
      <section className="w-full max-w-2xl rounded-3xl border border-zinc-800 bg-[#18181b] p-10 shadow-2xl shadow-black/20 sm:p-14">
        <p className="mb-5 text-xs font-semibold tracking-[0.2em] text-violet-400 uppercase">
          CreatorFlow · AI Creative Director
        </p>
        <h1 className="max-w-xl text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
          Your imagination starts here.
        </h1>
        <p className="mt-5 max-w-lg text-base leading-7 text-zinc-400 sm:text-lg">
          Describe an idea, and let your creative agent bring it to life.
        </p>
      </section>
    </main>
  );
}

export default App;
