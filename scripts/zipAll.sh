#!/bin/sh

# Script to make zip files for all directories from the current directory

startDir=`pwd`
for buildDir in `find . -maxdepth 1 -type d -not -name . -not -name dev -not -name tests -print`;
do
	# Make archive
	rm -f "$startDir/$(basename "$buildDir").zip"
	cd "$startDir/$buildDir" && zip -r "../$(basename $buildDir).zip" *;
done;
