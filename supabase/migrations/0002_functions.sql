-- BirthdayWish: RPC untuk alur pesanan/pembayaran.
-- Perubahan status hanya lewat fungsi ini; pelanggan tidak punya hak UPDATE langsung ke orders/payments.

-- Slug unik dari nama penerima: "maya-3f9a1c". SECURITY DEFINER agar unik terhadap semua situs (RLS menyembunyikan situs orang lain).
create or replace function public.generate_site_slug(p_name text)
returns text language plpgsql security definer
set search_path = ''
as $$
declare
  v_base text;
  v_slug text;
begin
  v_base := regexp_replace(lower(coalesce(p_name, '')), '[^a-z0-9]+', '-', 'g');
  v_base := trim(both '-' from v_base);
  v_base := left(v_base, 30);
  v_base := trim(both '-' from v_base);
  if v_base = '' then v_base := 'ucapan'; end if;
  loop
    v_slug := v_base || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 6);
    exit when not exists (select 1 from public.birthday_sites s where s.slug = v_slug);
  end loop;
  return v_slug;
end;
$$;

-- Buat pesanan + situs (belum terbit) dalam satu transaksi. SECURITY INVOKER: RLS tetap berlaku.
create or replace function public.create_order_with_site(
  p_template_slug text,
  p_recipient text,
  p_sender text,
  p_message text,
  p_extras text[],
  p_music text
)
returns table (order_id uuid, site_id uuid, slug text, code text)
language plpgsql security invoker
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_uid uuid := (select auth.uid());
  v_tpl uuid;
  v_order public.orders;
  v_site public.birthday_sites;
begin
  if v_uid is null then
    raise exception 'Belum masuk' using errcode = '28000';
  end if;
  select t.id into v_tpl from public.templates t where t.slug = p_template_slug and t.is_active;
  if v_tpl is null then
    raise exception 'Template tidak tersedia' using errcode = '22023';
  end if;

  insert into public.orders (user_id, template_id) values (v_uid, v_tpl) returning * into v_order;

  insert into public.birthday_sites (order_id, owner_id, template_id, slug, recipient_name, sender_name, message, extra_messages, music)
  values (v_order.id, v_uid, v_tpl, public.generate_site_slug(p_recipient),
          btrim(p_recipient), btrim(p_sender), btrim(p_message),
          coalesce(array(select btrim(x) from unnest(coalesce(p_extras, '{}')) x where btrim(x) <> ''), '{}'),
          coalesce(p_music, 'happy'))
  returning * into v_site;

  return query select v_order.id, v_site.id, v_site.slug, v_order.code;
end;
$$;

-- Pelanggan mengirim pembayaran (bukti opsional). Nominal diambil dari pesanan, bukan dari klien.
create or replace function public.submit_payment(p_order_id uuid, p_method text, p_proof_path text)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_order public.orders;
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'Belum masuk' using errcode = '28000';
  end if;
  select * into v_order from public.orders where id = p_order_id and user_id = v_uid for update;
  if v_order.id is null then
    raise exception 'Pesanan tidak ditemukan' using errcode = '42501';
  end if;
  if v_order.status not in ('awaiting_payment', 'rejected') then
    raise exception 'Pesanan tidak bisa dibayar pada status ini' using errcode = '22023';
  end if;
  if p_method not in ('transfer', 'qris') then
    raise exception 'Metode pembayaran tidak valid' using errcode = '22023';
  end if;
  if p_proof_path is not null and split_part(p_proof_path, '/', 1) <> v_uid::text then
    raise exception 'Path bukti tidak valid' using errcode = '22023';
  end if;

  insert into public.payments (order_id, user_id, method, amount_idr, proof_path)
  values (v_order.id, v_uid, p_method, v_order.total_idr, p_proof_path)
  returning id into v_id;

  update public.orders
     set status = 'pending_verification', paid_at = now(), reject_reason = null
   where id = v_order.id;
  return v_id;
end;
$$;

-- Admin memverifikasi/menolak. Verifikasi menerbitkan website.
create or replace function public.review_payment(p_payment_id uuid, p_approve boolean, p_reason text default null)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_pay public.payments;
begin
  if not public.is_admin() then
    raise exception 'Khusus admin' using errcode = '42501';
  end if;
  select * into v_pay from public.payments where id = p_payment_id for update;
  if v_pay.id is null or v_pay.status <> 'pending' then
    raise exception 'Pembayaran tidak ditemukan atau sudah diproses' using errcode = '22023';
  end if;

  if p_approve then
    update public.payments set status = 'verified', reviewed_by = v_uid, reviewed_at = now() where id = v_pay.id;
    update public.orders set status = 'active', verified_at = now(), verified_by = v_uid, reject_reason = null
     where id = v_pay.order_id;
    update public.birthday_sites set is_published = true, published_at = coalesce(published_at, now())
     where order_id = v_pay.order_id;
  else
    update public.payments
       set status = 'rejected', reject_reason = left(nullif(btrim(p_reason), ''), 300),
           reviewed_by = v_uid, reviewed_at = now()
     where id = v_pay.id;
    update public.orders set status = 'rejected', reject_reason = left(nullif(btrim(p_reason), ''), 300)
     where id = v_pay.order_id;
  end if;
end;
$$;

revoke all on function public.generate_site_slug(text) from public, anon;
revoke all on function public.create_order_with_site(text, text, text, text, text[], text) from public, anon;
revoke all on function public.submit_payment(uuid, text, text) from public, anon;
revoke all on function public.review_payment(uuid, boolean, text) from public, anon;
grant execute on function public.generate_site_slug(text) to authenticated;
grant execute on function public.create_order_with_site(text, text, text, text, text[], text) to authenticated;
grant execute on function public.submit_payment(uuid, text, text) to authenticated;
grant execute on function public.review_payment(uuid, boolean, text) to authenticated;
