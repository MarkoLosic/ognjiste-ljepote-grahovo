-- NULL keeps existing uploads in automatic classification mode.
ALTER TABLE public.gallery_images
  ADD COLUMN category text
  CHECK (category IN ('Planine', 'Priroda', 'Sela', 'Grad', 'Ostalo'));
