#!/bin/sh

# Script to unpack build archives and test extensions

testDir=tests

# Unpack and verify Chromium archive layout.
for packageArchive in `find . -maxdepth 1 -type f -name 'chromium.zip' -print`;
do
	unpackDir="$testDir/$(basename -s .zip "$packageArchive")"

	# Unpack
	echo "Unpack build \"$packageArchive\" to \"$unpackDir\"";
	mkdir -p "$unpackDir" && unzip -o "$packageArchive" -d "$unpackDir"

	echo;

	# Basic integrity checks
	echo "Check build \"$packageArchive\"";
	if [ ! -f "$unpackDir/manifest.json" ];
	then
		echo "Missing manifest.json in \"$packageArchive\"" >&2
		exit 1
	fi

	echo "OK: \"$packageArchive\"";
	echo;
done
