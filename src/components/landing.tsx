import { Link } from '@tanstack/react-router'
import { bigLink } from './look'
import { Lines } from './lines'
import { cn } from '@/ui/utils'

// A made-up person: what the card says after each step.
const EXAMPLE = [['Akun Google', 'ani.contoh@gmail.com'], ['NIP', '19900101 201501 2 001'], ['Nama', 'Ani Contoh']]
const STEPS = [
  ['Masuk dengan Google', 'Pakai akun Google Anda sendiri. Kata sandinya tidak pernah kami terima.'],
  ['Isi NIP', 'Supaya kami tahu akun itu milik siapa.'],
  ['Masukkan kode WhatsApp', 'Kode dikirim ke nomor yang terdaftar di Kepegawaian. Setelah itu kartu Anda siap dipakai.'],
]
// The same promise as on /privasi, in short.
const FACTS = [
  ['Aplikasi menerima dua hal', 'ID pegawai dan waktu masuk. Nama, email, dan foto dari akun Google tidak ikut dikirim.'],
  ['Google tetap milik Anda', 'Kami tidak meminta akses ke Gmail, Drive, atau kontak.'],
  ['Bisa dilepas kapan saja', 'Minta tim Kepegawaian melepas dan menghapus akun Google Anda dari Accounts.'],
]

/** What someone sees who opens the address without a login. It says nothing about anyone. */
export function Landing() {
  return (
    <>
      <main>
        <div className="hero flex min-h-[max(52rem,136vw)] flex-col lg:min-h-[max(42rem,56.25vw)]">
          <header className="flex items-center justify-between px-5.5 py-5 lg:px-16 lg:py-7">
            <p className="head text-[1.5625rem]">Accounts</p>
            <Link to="/masuk" className="font-semibold underline-offset-4 hover:underline">Masuk</Link>
          </header>
          <div className="mt-auto px-5.5 pb-7 lg:mt-0 lg:px-16 lg:pt-[clamp(2.5rem,5.5vw,7rem)]">
            <h1 className="head text-[4.125rem] leading-[0.96] lg:max-w-[6em] lg:text-[clamp(5.5rem,8.6vw,7.75rem)]">Satu kartu untuk semua.</h1>
            <p className="mt-3.5 mb-4 max-w-[34ch] text-[1.0625rem] lg:mt-7 lg:mb-7.5 lg:text-xl">
              Akun Google Anda jadi kartu masuk ke Kinara, Menara, Suaraku, Sigura, dan New Reminders.
            </p>
            <Link to="/masuk" className={cn(bigLink, 'w-fit px-7')}>Masuk ke Accounts</Link>
          </div>
        </div>

        <section className="bg-white px-5.5 py-16 lg:px-16 lg:py-27">
          <h2 className="head max-w-[13ch] text-[2.875rem] lg:text-7xl">Kartunya terisi sekali saja.</h2>
          <ol className="mt-8 grid list-none gap-11 p-0 lg:mt-14 lg:grid-cols-3 lg:gap-9">
            {STEPS.map(([title, text], step) => (
              <li key={title} className="m-0">
                <div aria-hidden="true" className="relative overflow-hidden rounded-[18px] bg-[#fbfcfc] shadow-[0_0_0_1px_#dfe5ea,0_18px_40px_-18px_rgb(12_35_64/0.35)]">
                  <Lines className="h-32" />
                  <p className="head relative h-32 px-6.5 pt-5.5 text-[1.625rem] text-white">Accounts</p>
                  <dl className="grid gap-3.5 px-6.5 pt-3 pb-6.5">
                    {EXAMPLE.map(([label, value], line) => (
                      <div key={label}>
                        <dt className="text-sm text-content-secondary">{label}</dt>
                        <dd className={cn('h-8 text-[1.4375rem] leading-8 font-semibold tabular-nums whitespace-nowrap [font-stretch:84%] lg:max-xl:text-xl', line > step && 'mt-1 h-7 rounded-md bg-border')}>
                          {line <= step && value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
                <h3 className="mt-5 mb-1.5 text-[1.5625rem] font-bold tracking-tight lg:mt-7.5">{title}</h3>
                <p className="max-w-[36ch] text-[1.0625rem] text-content-secondary">{text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="relative grid gap-8 overflow-hidden bg-foreground px-5.5 pt-16 pb-44 text-white lg:grid-cols-2 lg:gap-20 lg:px-16 lg:py-27">
          <svg viewBox="0 0 1100 640" aria-hidden="true" fill="none" strokeWidth="18" className="absolute -right-50 -bottom-62 w-160 max-w-none overflow-visible lg:right-auto lg:-bottom-87 lg:-left-57 lg:w-225">
            <ellipse cx="560" cy="330" rx="520" ry="270" transform="rotate(-14 560 330)" stroke="#0093dd" />
            <ellipse cx="590" cy="350" rx="520" ry="270" transform="rotate(-14 590 350)" stroke="#eb891b" />
            <ellipse cx="620" cy="370" rx="520" ry="270" transform="rotate(-14 620 370)" stroke="#68b92e" />
          </svg>
          <h2 className="head relative max-w-[13ch] text-[2.875rem] text-white lg:text-7xl">Aplikasi hanya membaca ID pegawai.</h2>
          <dl className="relative grid content-start gap-7.5">
            {FACTS.map(([title, text]) => (
              <div key={title}>
                <dt className="text-xl font-semibold lg:text-2xl">{title}</dt>
                <dd className="mt-1.5 max-w-[46ch] text-[1.0625rem] text-[#c6d2df]">{text}</dd>
              </div>
            ))}
          </dl>
        </section>
      </main>

      <footer className="flex flex-wrap justify-between gap-x-8 gap-y-1.5 px-5.5 py-6 text-[0.9375rem] text-content-secondary lg:px-16">
        <span>BPS Provinsi Kalimantan Utara</span>
        <Link to="/privasi" className="underline underline-offset-4">Kebijakan privasi</Link>
      </footer>
    </>
  )
}
