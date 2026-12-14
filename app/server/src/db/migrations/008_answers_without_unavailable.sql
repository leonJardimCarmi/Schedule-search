-- What was sent in the shape of 7.2b (with "unavailable" and a note for each
-- day) is deleted: 7.2c answers only "available" and "preferred", and a day has
-- hours and "a double is fine" instead of a note (the user's choice). They were
-- only tried out, on the day of 7.2b. The rounds themselves stay.
DELETE FROM availability_submissions;
