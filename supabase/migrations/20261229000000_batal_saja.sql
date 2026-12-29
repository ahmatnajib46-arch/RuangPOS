-- Membatalkan transaksi hanya boleh mengubah status batal, bukan total, isi, atau tanggalnya.
create or replace function public.keep_sale() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.voided and not old.voided then
    old.voided := true;
    old.void_reason := new.void_reason;
    old.voided_at := new.voided_at;
  end if;
  return old;
end $$;
